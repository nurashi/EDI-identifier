package server

import (
	"bytes"
	"context"
	"encoding/csv"
	"encoding/json"
	"io"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"testing"

	"github.com/gin-gonic/gin"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/nurashi/EDI-identifier/backend/internal/compare"
	"github.com/nurashi/EDI-identifier/backend/internal/extract"
	"github.com/nurashi/EDI-identifier/backend/internal/library"
)

func TestMain(m *testing.M) {
	gin.SetMode(gin.TestMode)
	os.Exit(m.Run())
}

func TestHealthz(t *testing.T) {
	w := httptest.NewRecorder()
	New(nil).ServeHTTP(w, httptest.NewRequest(http.MethodGet, "/healthz", nil))

	if w.Code != http.StatusOK {
		t.Fatalf("status = %d, want %d", w.Code, http.StatusOK)
	}
	if got, want := w.Body.String(), `{"status":"ok"}`; got != want {
		t.Fatalf("body = %s, want %s", got, want)
	}
}

func timeCodes(values ...string) extract.Document {
	return extract.Document{
		Pages: []string{"AT707 Time Code " + strings.Join(values, " ")},
		Requirements: []compare.Requirement{{
			Key:      compare.Key{Segment: "AT7", Position: "140", Loop: []string{"0200", "0205"}, Element: "AT707"},
			Usage:    compare.Usage{Declared: "required"},
			Codes:    &compare.Codes{Mode: "enumerated", Values: values},
			Evidence: []compare.Evidence{{Page: 1, Excerpt: "AT707 Time Code", Supports: []string{"codes"}}},
		}},
	}
}

func misquoted() extract.Document {
	doc := timeCodes("LT")
	doc.Requirements[0].Evidence[0].Excerpt = "AT706 Time"
	return doc
}

func uncited() extract.Document {
	doc := timeCodes("LT")
	doc.Requirements[0].Evidence = nil
	return doc
}

func unstorable() extract.Document {
	doc := timeCodes("LT")
	doc.Requirements[0].Conditions = []compare.Condition{{Kind: "semantic", Text: "local\x00time"}}
	return doc
}

var documents = map[string]extract.Document{
	"local time":     timeCodes("LT"),
	"zoned time":     timeCodes("CT", "ET"),
	"new local time": timeCodes("LT", "UT"),
	"misquoted":      misquoted(),
	"uncited":        uncited(),
	"unstorable":     unstorable(),
	"empty":          {Pages: []string{"cover"}},
}

func fakeExtractor(w http.ResponseWriter, r *http.Request) {
	pdf, _ := io.ReadAll(r.Body)
	doc, ok := documents[string(pdf)]
	if string(pdf) == "crash" {
		w.WriteHeader(http.StatusInternalServerError)
		return
	}
	if string(pdf) == "slow" {
		w.WriteHeader(http.StatusGatewayTimeout)
		return
	}
	if !ok {
		w.WriteHeader(http.StatusUnprocessableEntity)
		json.NewEncoder(w).Encode(map[string]string{"error": "guide layout not recognised"})
		return
	}
	json.NewEncoder(w).Encode(doc)
}

type api struct {
	t       *testing.T
	handler http.Handler
	pdfs    string
}

func newAPI(t *testing.T) api {
	t.Helper()
	url := os.Getenv("TEST_DATABASE_URL")
	if url == "" {
		t.Skip("TEST_DATABASE_URL is not set")
	}
	db, err := pgxpool.New(t.Context(), url)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(db.Close)
	extractor := httptest.NewServer(http.HandlerFunc(fakeExtractor))
	t.Cleanup(extractor.Close)
	pdfs := t.TempDir()
	lib, err := library.Open(t.Context(), db, pdfs, extract.NewClient(extractor.URL))
	if err != nil {
		t.Fatal(err)
	}
	if _, err := db.Exec(t.Context(), "TRUNCATE guides CASCADE"); err != nil {
		t.Fatal(err)
	}
	return api{t, New(lib), pdfs}
}

func (a api) do(r *http.Request, status int) *httptest.ResponseRecorder {
	a.t.Helper()
	w := httptest.NewRecorder()
	a.handler.ServeHTTP(w, r)
	if w.Code != status {
		a.t.Fatalf("%s %s: status = %d, want %d, body %s", r.Method, r.URL, w.Code, status, w.Body)
	}
	return w
}

func (a api) get(path string, status int) *httptest.ResponseRecorder {
	a.t.Helper()
	return a.do(httptest.NewRequest(http.MethodGet, path, nil), status)
}

func (a api) upload(pdf string, fields map[string]string, status int) *httptest.ResponseRecorder {
	a.t.Helper()
	return a.do(uploadRequest(pdf, fields), status)
}

func uploadRequest(pdf string, fields map[string]string) *http.Request {
	var body bytes.Buffer
	form := multipart.NewWriter(&body)
	for name, value := range fields {
		form.WriteField(name, value)
	}
	if pdf != "" {
		file, _ := form.CreateFormFile("file", "guide.pdf")
		io.WriteString(file, pdf)
	}
	form.Close()
	r := httptest.NewRequest(http.MethodPost, "/api/guides", &body)
	r.Header.Set("Content-Type", form.FormDataContentType())
	return r
}

func (a api) imported(pdf, partner string, status int) library.Version {
	a.t.Helper()
	return decode[library.Version](a.t, a.upload(pdf, guideFields(partner), status))
}

func guideFields(partner string) map[string]string {
	return map[string]string{
		"partner": partner, "partner_role": "shipper", "transaction_set": "214", "version": "004010",
		"revision_date": "2022-09-13",
	}
}

func decode[T any](t *testing.T, w *httptest.ResponseRecorder) T {
	t.Helper()
	var v T
	if err := json.Unmarshal(w.Body.Bytes(), &v); err != nil {
		t.Fatalf("%v in %s", err, w.Body)
	}
	return v
}

func TestImportKeepsOneVersionPerPDF(t *testing.T) {
	a := newAPI(t)
	first := a.imported("local time", "C.H. Robinson", http.StatusCreated)
	if first.Guide.ID != "c-h-robinson-214-004010-v1" || first.Number != 1 || first.Requirements != 1 {
		t.Fatalf("first version = %+v", first)
	}
	if first.Guide.RevisionDate != "2022-09-13" || first.Guide.Source.Pages != 1 {
		t.Fatalf("first guide = %+v", first.Guide)
	}
	if again := a.imported("local time", "C.H. Robinson", http.StatusOK); again.Guide.ID != first.Guide.ID {
		t.Fatalf("same PDF became %s", again.Guide.ID)
	}
	if next := a.imported("new local time", "C.H. Robinson", http.StatusCreated); next.Number != 2 {
		t.Fatalf("new revision = %+v", next)
	}
	if all := decode[[]library.Version](t, a.get("/api/guides", http.StatusOK)); len(all) != 2 {
		t.Fatalf("stored versions = %+v", all)
	}
}

func TestNewVersionRenamesThePartner(t *testing.T) {
	a := newAPI(t)
	a.imported("local time", "ACME Inc", http.StatusCreated)
	fields := guideFields("Acme, Inc.")
	fields["partner_role"] = "3pl"
	next := decode[library.Version](t, a.upload("new local time", fields, http.StatusCreated))
	if next.Guide.Partner != "Acme, Inc." || next.Number != 2 {
		t.Fatalf("new version = %+v", next)
	}
	for _, v := range decode[[]library.Version](t, a.get("/api/guides", http.StatusOK)) {
		if v.Guide.Partner != "Acme, Inc." || v.Guide.PartnerRole != "3pl" {
			t.Errorf("version %d = %+v", v.Number, v.Guide)
		}
	}
}

func TestStoredGuideAndPDF(t *testing.T) {
	a := newAPI(t)
	id := a.imported("local time", "KBX", http.StatusCreated).Guide.ID

	guide := decode[compare.Guide](t, a.get("/api/guides/"+id, http.StatusOK))
	if len(guide.Requirements) != 1 || guide.Requirements[0].Key.Element != "AT707" {
		t.Fatalf("guide = %+v", guide)
	}
	pdf := a.get("/api/guides/"+id+"/pdf", http.StatusOK)
	if pdf.Body.String() != "local time" || pdf.Header().Get("Content-Type") != "application/pdf" {
		t.Fatalf("pdf = %q, %v", pdf.Body, pdf.Header())
	}
	a.get("/api/guides/unknown", http.StatusNotFound)
	a.get("/api/guides/unknown/pdf", http.StatusNotFound)
}

func TestLostPDF(t *testing.T) {
	a := newAPI(t)
	id := a.imported("local time", "KBX", http.StatusCreated).Guide.ID
	if err := os.RemoveAll(a.pdfs); err != nil {
		t.Fatal(err)
	}

	w := a.get("/api/guides/"+id+"/pdf", http.StatusNotFound)
	if got, want := w.Body.String(), `{"error":"PDF of the guide is missing"}`; got != want {
		t.Fatalf("body = %s, want %s", got, want)
	}
}

func TestComparison(t *testing.T) {
	a := newAPI(t)
	left := a.imported("local time", "KBX", http.StatusCreated).Guide.ID
	right := a.imported("zoned time", "Domtar", http.StatusCreated).Guide.ID
	query := "?left=" + left + "&right=" + right

	report := decode[compare.Report](t, a.get("/api/comparison"+query, http.StatusOK))
	var codes compare.Finding
	for _, f := range report.Findings {
		if f.Category == "codes" {
			codes = f
		}
	}
	if codes.Verdict != compare.Different || codes.Left != "LT" || codes.Right != "CT, ET" || len(codes.RightValue.Codes) != 2 || len(codes.LeftEvidence) != 1 {
		t.Fatalf("codes finding = %+v", codes)
	}

	rows, err := csv.NewReader(a.get("/api/comparison.csv"+query, http.StatusOK).Body).ReadAll()
	if err != nil || len(rows) != 1+len(report.Findings) {
		t.Fatalf("rows = %q, err = %v", rows, err)
	}

	a.get("/api/comparison?left="+left, http.StatusBadRequest)
	a.get("/api/comparison?left="+left+"&right=unknown", http.StatusNotFound)
}

func TestComparisonNeedsOneTransactionSet(t *testing.T) {
	a := newAPI(t)
	left := a.imported("local time", "KBX", http.StatusCreated).Guide.ID
	tender := guideFields("KBX")
	tender["transaction_set"] = "204"
	right := decode[library.Version](t, a.upload("zoned time", tender, http.StatusCreated)).Guide.ID

	a.get("/api/comparison?left="+left+"&right="+right, http.StatusUnprocessableEntity)
}

func TestRejectedImportStoresNothing(t *testing.T) {
	a := newAPI(t)
	for pdf, want := range map[string]string{
		"scan":      "guide layout not recognised",
		"misquoted": "excerpts not found",
		"uncited":   "cites no page",
		"empty":     "no requirements found",
	} {
		if body := a.upload(pdf, guideFields("KBX"), http.StatusUnprocessableEntity).Body.String(); !strings.Contains(body, want) {
			t.Errorf("%s: body = %s, want %q", pdf, body, want)
		}
	}
	a.upload("crash", guideFields("KBX"), http.StatusBadGateway)
	a.upload("slow", guideFields("KBX"), http.StatusGatewayTimeout)

	if all := a.get("/api/guides", http.StatusOK).Body.String(); all != "[]" {
		t.Fatalf("stored versions = %s", all)
	}
}

func TestFailedImportLeavesNoPDF(t *testing.T) {
	a := newAPI(t)
	a.upload("unstorable", guideFields("KBX"), http.StatusInternalServerError)

	if left, err := os.ReadDir(a.pdfs); err != nil || len(left) != 0 {
		t.Fatalf("pdf dir = %v, err = %v", left, err)
	}
}

func TestImportStopsWhenTheClientGoesAway(t *testing.T) {
	a := newAPI(t)
	ctx, cancel := context.WithCancel(t.Context())
	cancel()
	a.handler.ServeHTTP(httptest.NewRecorder(), uploadRequest("local time", guideFields("KBX")).WithContext(ctx))

	if all := a.get("/api/guides", http.StatusOK).Body.String(); all != "[]" {
		t.Fatalf("stored versions = %s", all)
	}
}

func TestImportChecksTheForm(t *testing.T) {
	a := newAPI(t)
	for field, value := range map[string]string{
		"partner":         "",
		"partner_role":    "broker",
		"transaction_set": "21",
		"version":         "4010",
		"revision_date":   "13.09.2022",
		"url":             "javascript:alert(1)",
	} {
		fields := guideFields("KBX")
		fields[field] = value
		if body := a.upload("local time", fields, http.StatusBadRequest).Body.String(); !strings.Contains(body, `"`+field+" is") {
			t.Errorf("%s=%q: body = %s", field, value, body)
		}
	}
	a.upload("", guideFields("KBX"), http.StatusBadRequest)
}
