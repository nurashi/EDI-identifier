package library

import (
	"context"
	_ "embed"
	"errors"
	"fmt"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/nurashi/EDI-identifier/backend/internal/compare"
)

//go:embed schema.sql
var schema string

var ErrNotFound = errors.New("guide not found")

type store struct {
	db *pgxpool.Pool
}

const selectVersion = `
SELECT v.id, g.partner, g.partner_role, g.transaction_set, g.x12_version,
       v.revision, v.revision_date, v.source_url, v.sha256, v.pages, v.number, v.imported_at,
       jsonb_array_length(v.requirements),
       jsonb_array_length(jsonb_path_query_array(v.requirements, '$[*] ? (exists (@.review))'))
FROM guide_versions v
JOIN guides g ON g.id = v.guide_id
`

func scanVersion(row pgx.CollectableRow) (Version, error) {
	var (
		v            Version
		revisionDate *time.Time
	)
	err := row.Scan(
		&v.Guide.ID, &v.Guide.Partner, &v.Guide.PartnerRole, &v.Guide.TransactionSet, &v.Guide.Version,
		&v.Guide.Revision, &revisionDate, &v.Guide.Source.URL, &v.Guide.Source.SHA256, &v.Guide.Source.Pages,
		&v.Number, &v.ImportedAt, &v.Requirements, &v.Flagged,
	)
	if revisionDate != nil {
		v.Guide.RevisionDate = revisionDate.Format(time.DateOnly)
	}
	v.Guide.Source.Retrieved = v.ImportedAt.UTC().Format(time.DateOnly)
	return v, err
}

func (s store) list(ctx context.Context) ([]Version, error) {
	rows, err := s.db.Query(ctx, selectVersion+"ORDER BY g.partner, g.id, v.number")
	if err != nil {
		return nil, err
	}
	return pgx.AppendRows([]Version{}, rows, scanVersion)
}

func (s store) byID(ctx context.Context, id string) (Version, error) {
	return s.one(ctx, "WHERE v.id = $1", id)
}

func (s store) bySHA256(ctx context.Context, sha256 string) (Version, error) {
	return s.one(ctx, "WHERE v.sha256 = $1", sha256)
}

func (s store) one(ctx context.Context, where string, arg string) (Version, error) {
	rows, err := s.db.Query(ctx, selectVersion+where, arg)
	if err != nil {
		return Version{}, err
	}
	v, err := pgx.CollectExactlyOneRow(rows, scanVersion)
	if errors.Is(err, pgx.ErrNoRows) {
		return Version{}, ErrNotFound
	}
	return v, err
}

func (s store) requirements(ctx context.Context, id string) ([]compare.Requirement, error) {
	var rs []compare.Requirement
	err := s.db.QueryRow(ctx, "SELECT requirements FROM guide_versions WHERE id = $1", id).Scan(&rs)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, ErrNotFound
	}
	return rs, err
}

func (s store) add(ctx context.Context, guideID string, g compare.Guide) (created bool, err error) {
	err = pgx.BeginFunc(ctx, s.db, func(tx pgx.Tx) error {
		_, err := tx.Exec(ctx, `
			INSERT INTO guides (id, partner, partner_role, transaction_set, x12_version)
			VALUES ($1, $2, $3, $4, $5)
			ON CONFLICT (id) DO UPDATE SET partner = EXCLUDED.partner, partner_role = EXCLUDED.partner_role`,
			guideID, g.Meta.Partner, g.Meta.PartnerRole, g.Meta.TransactionSet, g.Meta.Version)
		if err != nil {
			return err
		}
		var number int
		err = tx.QueryRow(ctx,
			"SELECT coalesce(max(number), 0) + 1 FROM guide_versions WHERE guide_id = $1", guideID).Scan(&number)
		if err != nil {
			return err
		}
		tag, err := tx.Exec(ctx, `
			INSERT INTO guide_versions (id, guide_id, number, revision, revision_date, source_url, sha256, pages, requirements)
			VALUES ($1, $2, $3, $4, nullif($5, '')::date, $6, $7, $8, $9)
			ON CONFLICT (sha256) DO NOTHING`,
			fmt.Sprintf("%s-v%d", guideID, number), guideID, number, g.Meta.Revision, g.Meta.RevisionDate,
			g.Meta.Source.URL, g.Meta.Source.SHA256, g.Meta.Source.Pages, g.Requirements)
		created = tag.RowsAffected() == 1
		return err
	})
	return created, err
}
