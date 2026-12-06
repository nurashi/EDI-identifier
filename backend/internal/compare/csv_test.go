package compare

import (
	"bytes"
	"encoding/csv"
	"testing"
)

func TestWriteCSV(t *testing.T) {
	reports := []Report{{
		Left: "a", Right: "b",
		Findings: []Finding{{
			Category: "codes", Verdict: Different, LeftKey: "AT7@140/AT707", RightKey: "AT7@140/AT707",
			Left: "LT", Right: "CT, ET", Detail: "only in a: LT", LeftPages: []int{21}, RightPages: []int{14, 15},
		}},
		LeftOnly: []Absent{{Key: "K1@170", Pages: []int{5}}},
	}}
	var buf bytes.Buffer
	if err := WriteCSV(&buf, reports); err != nil {
		t.Fatal(err)
	}
	rows, err := csv.NewReader(&buf).ReadAll()
	if err != nil {
		t.Fatal(err)
	}
	if len(rows) != 3 || rows[1][3] != "different" || rows[1][10] != "p.14,15" || rows[2][3] != "only_left" || rows[2][4] != "K1@170" {
		t.Fatalf("rows = %q", rows)
	}
}
