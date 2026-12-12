package compare

import (
	"reflect"
	"testing"
)

func TestFindingValues(t *testing.T) {
	loop := []string{"0200"}
	note := func(texts ...string) []Condition {
		var out []Condition
		for _, text := range texts {
			out = append(out, Condition{Kind: "semantic", Text: text})
		}
		return out
	}

	at7 := req("AT7", "140", "", loop, nil)
	at7.MaxUse = 1
	at7.Conditions = []Condition{
		{Kind: "syntax", Text: "AT705 is required."},
		{Kind: "syntax", Text: "C0706 - If AT707 is present, then AT706 is required."},
	}
	at702 := withCodes(req("AT7", "140", "AT702", loop, nil), "X", "Y")
	at704 := req("AT7", "140", "AT704", loop, nil)
	at704.Codes = &Codes{Mode: "reference", Ref: "AT703"}
	ms1 := req("MS1", "143", "", loop, nil)
	ms1.Conditions = note("Send the city.", "Send the state.")
	l := Guide{Meta: Meta{ID: "l"}, Requirements: []Requirement{at7, at702, at704, ms1}}

	rat7 := req("AT7", "140", "", loop, nil)
	rat7.Usage = Usage{Declared: "unknown"}
	rat7.LoopRepeat = 10
	rat7.Conditions = []Condition{{Kind: "syntax", Text: "AT705 is required."}}
	rms1 := req("MS1", "143", "", loop, nil)
	rms1.Conditions = note("send the city.")
	r := Guide{Meta: Meta{ID: "r"}, Requirements: []Requirement{
		rat7,
		withCodes(req("AT7", "140", "AT702", loop, nil), "Y", "Z"),
		withCodes(req("AT7", "140", "AT704", loop, nil), "AA"),
		rms1,
	}}

	found := map[string]Finding{}
	for _, f := range Diff(l, r, Exact).Findings {
		found[f.LeftKey+" "+f.Category] = f
	}
	for name, c := range map[string]struct {
		key         string
		left, right Value
		statedBy    string
	}{
		"usage stated by one guide": {
			key:      "0200:AT7@140 usage",
			left:     Value{Level: "required", Label: "M"},
			statedBy: "left",
		},
		"limits stated by different guides": {
			key:      "0200:AT7@140 repetition",
			left:     Value{MaxUse: 1},
			right:    Value{LoopRepeat: 10},
			statedBy: "both",
		},
		"rules the other guide does not imply": {
			key:   "0200:AT7@140 syntax",
			left:  Value{Rules: []string{"AT705 is required", "C0706 - If AT707 is present, then AT706 is required"}, Unshared: []string{"C0706 - If AT707 is present, then AT706 is required"}},
			right: Value{Rules: []string{"AT705 is required"}},
		},
		"codes missing from the other list": {
			key:   "0200:AT7@140/AT702 codes",
			left:  Value{Codes: []string{"X", "Y"}, Unshared: []string{"X"}},
			right: Value{Codes: []string{"Y", "Z"}, Unshared: []string{"Z"}},
		},
		"reference to a list the guide does not give": {
			key:      "0200:AT7@140/AT704 codes",
			left:     Value{Reference: "AT703"},
			right:    Value{Codes: []string{"AA"}},
			statedBy: "right",
		},
		"notes the other guide does not have": {
			key:   "0200:MS1@143 condition",
			left:  Value{Rules: []string{"Send the city.", "Send the state."}, Unshared: []string{"Send the state."}},
			right: Value{Rules: []string{"send the city."}},
		},
	} {
		t.Run(name, func(t *testing.T) {
			f, ok := found[c.key]
			if !ok {
				t.Fatalf("no finding %s", c.key)
			}
			if !reflect.DeepEqual(f.LeftValue, c.left) || !reflect.DeepEqual(f.RightValue, c.right) || f.StatedBy != c.statedBy {
				t.Fatalf("left = %+v, right = %+v, stated by %q", f.LeftValue, f.RightValue, f.StatedBy)
			}
		})
	}
}
