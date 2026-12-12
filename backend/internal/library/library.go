package library

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"fmt"
	"os"
	"regexp"
	"strings"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/nurashi/EDI-identifier/backend/internal/compare"
	"github.com/nurashi/EDI-identifier/backend/internal/extract"
)

type Version struct {
	Guide        compare.Meta `json:"guide"`
	Number       int          `json:"number"`
	Requirements int          `json:"requirements"`
	Flagged      int          `json:"flagged"`
	ImportedAt   time.Time    `json:"imported_at"`
}

type InputError struct {
	Reason string
}

func (e *InputError) Error() string { return e.Reason }

type Library struct {
	store     store
	files     files
	extractor *extract.Client
}

func Open(ctx context.Context, db *pgxpool.Pool, pdfDir string, extractor *extract.Client) (*Library, error) {
	if _, err := db.Exec(ctx, schema); err != nil {
		return nil, fmt.Errorf("create tables: %w", err)
	}
	if err := os.MkdirAll(pdfDir, 0o755); err != nil {
		return nil, err
	}
	return &Library{store: store{db}, files: files{pdfDir}, extractor: extractor}, nil
}

func (l *Library) Versions(ctx context.Context) ([]Version, error) {
	return l.store.list(ctx)
}

func (l *Library) Guide(ctx context.Context, id string) (compare.Guide, error) {
	v, err := l.store.byID(ctx, id)
	if err != nil {
		return compare.Guide{}, err
	}
	rs, err := l.store.requirements(ctx, id)
	return compare.Guide{Meta: v.Guide, Requirements: rs}, err
}

func (l *Library) PDFPath(ctx context.Context, id string) (string, error) {
	v, err := l.store.byID(ctx, id)
	if err != nil {
		return "", err
	}
	return l.files.stored(v.Guide.Source.SHA256)
}

func (l *Library) Compare(ctx context.Context, leftID, rightID string) (compare.Report, error) {
	left, err := l.Guide(ctx, leftID)
	if err != nil {
		return compare.Report{}, err
	}
	right, err := l.Guide(ctx, rightID)
	if err != nil {
		return compare.Report{}, err
	}
	if left.Meta.TransactionSet != right.Meta.TransactionSet {
		return compare.Report{}, &InputError{fmt.Sprintf("guides describe different messages: %s and %s",
			left.Meta.TransactionSet, right.Meta.TransactionSet)}
	}
	return compare.Diff(left, right, compare.Qualifier), nil
}

func (l *Library) Import(ctx context.Context, meta compare.Meta, pdf []byte) (v Version, created bool, err error) {
	id, err := guideID(meta)
	if err != nil {
		return Version{}, false, err
	}
	sum := sha256.Sum256(pdf)
	meta.Source.SHA256 = hex.EncodeToString(sum[:])
	if v, err := l.store.bySHA256(ctx, meta.Source.SHA256); !errors.Is(err, ErrNotFound) {
		return v, false, err
	}

	guide, err := l.read(ctx, meta, pdf)
	if err != nil {
		return Version{}, false, err
	}
	if err := l.files.save(meta.Source.SHA256, pdf); err != nil {
		return Version{}, false, err
	}
	created, err = l.store.add(ctx, id, guide)
	if err != nil {
		return Version{}, false, errors.Join(err, l.discard(context.WithoutCancel(ctx), meta.Source.SHA256))
	}
	v, err = l.store.bySHA256(ctx, meta.Source.SHA256)
	return v, created, err
}

func (l *Library) discard(ctx context.Context, sha256 string) error {
	if _, err := l.store.bySHA256(ctx, sha256); !errors.Is(err, ErrNotFound) {
		return err
	}
	return l.files.remove(sha256)
}

func (l *Library) read(ctx context.Context, meta compare.Meta, pdf []byte) (compare.Guide, error) {
	doc, err := l.extractor.Extract(ctx, pdf)
	if rejected, ok := errors.AsType[*extract.RejectedError](err); ok {
		return compare.Guide{}, &InputError{rejected.Reason}
	}
	if err != nil {
		return compare.Guide{}, err
	}
	meta.Source.Pages = len(doc.Pages)
	guide := compare.Guide{Meta: meta, Requirements: doc.Requirements}
	if len(guide.Requirements) == 0 {
		return compare.Guide{}, &InputError{"no requirements found in the guide"}
	}
	if err := guide.Validate(); err != nil {
		return compare.Guide{}, &InputError{"guide is inconsistent: " + err.Error()}
	}
	if misses := compare.CheckEvidence(guide, doc.Pages); len(misses) > 0 {
		return compare.Guide{}, &InputError{fmt.Sprintf("%d excerpts not found on their page, first: %s on page %d",
			len(misses), misses[0].Key, misses[0].Page)}
	}
	return guide, nil
}

var separators = regexp.MustCompile(`[^a-z0-9]+`)

func guideID(meta compare.Meta) (string, error) {
	partner := strings.Trim(separators.ReplaceAllString(strings.ToLower(meta.Partner), "-"), "-")
	if partner == "" {
		return "", &InputError{"partner name needs at least one Latin letter or digit"}
	}
	return strings.Join([]string{partner, meta.TransactionSet, meta.Version}, "-"), nil
}
