package compare

import (
	"slices"
	"strings"
	"testing"
)

func readings(segment string, left, right []string) (reading, reading) {
	read := func(texts []string) reading {
		r := Requirement{Key: Key{Segment: segment}}
		for _, t := range texts {
			r.Conditions = append(r.Conditions, Condition{Kind: "syntax", Text: t})
		}
		return readConditions(r)
	}
	return read(left), read(right)
}

func TestReadRule(t *testing.T) {
	for _, c := range []struct {
		segment, text, want string
	}{
		{"L11", "L1101 is required.", "=> L1101"},
		{"AT8", "AT801, AT802, AT803, AT804 are required.", "=> AT801; => AT802; => AT803; => AT804"},
		{"L11", "R0103 - At least one of L1101 or L1103 is required.", "=> L1101 or L1103"},
		{"B10", "E0105 - Only one of B1001 or B1005 may be present.", "B1001 and B1005 =>"},
		{"AT7", "C0706 - If AT707 is present, then AT706 is required.", "AT707 => AT706"},
		{"MS1", "L010203 - If MS101 is present, then at least one of MS102 or MS103 is required.", "MS101 => MS102 or MS103"},
		{"AT8", "P010203 - If either AT801, AT802 or AT803 are present, then the others are required.",
			"AT801 => AT802; AT802 => AT801; AT802 => AT803; AT803 => AT802; AT801 => AT803; AT803 => AT801"},
		{"L11", "P0102: If either L1101 or L1102 are present then both are required", "L1101 => L1102; L1102 => L1101"},
		{"MS1", "If MS101 is present, then MS102 or MS103 is required.", "MS101 => MS102 or MS103"},
	} {
		rule, ok := readRule(c.segment, c.text)
		if !ok {
			t.Errorf("%q is not read", c.text)
			continue
		}
		want := strings.Split(c.want, "; ")
		slices.Sort(want)
		if got := implicationTexts(rule.implications); !slices.Equal(got, want) {
			t.Errorf("%q = %q, want %q", c.text, got, want)
		}
	}
}

func implicationTexts(implications []implication) []string {
	out := make([]string, len(implications))
	for i, im := range implications {
		out[i] = strings.TrimSpace(strings.Join(im.given, " and ") + " => " + strings.Join(im.then, " or "))
	}
	slices.Sort(out)
	return out
}

func TestDiffSyntax(t *testing.T) {
	for name, c := range map[string]struct {
		segment     string
		left, right []string
		verdict     Verdict
		detail      string
	}{
		"same rule with and without its code": {
			segment: "L11",
			left:    []string{"P0102 - If either L1101 or L1102 is present, then the other is required."},
			right:   []string{"If either L1101 or L1102 is present, then the other is required"},
			verdict: Same,
		},
		"code read when the words are not": {
			segment: "L11",
			left:    []string{"P0102: If either L1101 or L1102 are present then both are required"},
			right:   []string{"If either L1101 or L1102 is present, then the other is required."},
			verdict: Same,
		},
		"pair written as two conditions": {
			segment: "MS1",
			left:    []string{"If either MS101 or MS102 is present, then the other is required."},
			right:   []string{"If MS101 is present, then MS102 is required.", "If MS102 is present, then MS101 is required."},
			verdict: Same,
		},
		"same condition in opposite directions": {
			segment: "AT7",
			left:    []string{"C0706 - If AT707 is present, then AT706 is required."},
			right:   []string{"If AT706 is present then AT707 is required."},
			verdict: Different,
			detail:  "only in l: C0706 - If AT707 is present, then AT706 is required; only in r: If AT706 is present then AT707 is required",
		},
		"required element implies the weaker rule": {
			segment: "AT7",
			left:    []string{"C0605 - If AT706 is present, then AT705 is required."},
			right:   []string{"AT705 is required."},
			verdict: Different,
			detail:  "only in r: AT705 is required",
		},
		"implied through another element": {
			segment: "MS1",
			left:    []string{"If MS103 is present, then MS102 is required."},
			right: []string{
				"If MS103 is present, then MS101 is required.",
				"If either MS101 or MS102 is present, then the other is required.",
				"If MS102 is present, then MS103 is required.",
			},
			verdict: Different,
			detail: "only in r: If MS103 is present, then MS101 is required | " +
				"If either MS101 or MS102 is present, then the other is required | If MS102 is present, then MS103 is required",
		},
		"one of three is not one of two": {
			segment: "MS1",
			left:    []string{"If MS101 is present, then at least one of MS102 or MS103 is required."},
			right:   []string{"L01020304 - If MS101 is present, then at least one of MS102, MS103 or MS104 is required."},
			verdict: Different,
			detail:  "only in l: If MS101 is present, then at least one of MS102 or MS103 is required",
		},
		"either of two written with or": {
			segment: "L11",
			left:    []string{"R0103 - At least one of L1101 or L1103 is required."},
			right:   []string{"L1101 or L1103 is required."},
			verdict: Same,
		},
		"one of two after a condition written with or": {
			segment: "MS1",
			left:    []string{"L010203 - If MS101 is present, then at least one of MS102 or MS103 is required."},
			right:   []string{"If MS101 is present, then MS102 or MS103 is required."},
			verdict: Same,
		},
		"each of a list written with and": {
			segment: "AT8",
			left:    []string{"AT801, AT802, AT803, AT804 are required."},
			right:   []string{"AT801, AT802 and AT803 are required."},
			verdict: Different,
			detail:  "only in l: AT801, AT802, AT803, AT804 are required",
		},
		"either of two is weaker than one of them": {
			segment: "L11",
			left:    []string{"L1101 is required."},
			right:   []string{"R0103 - At least one of L1101 or L1103 is required."},
			verdict: Different,
			detail:  "only in l: L1101 is required",
		},
		"capital letters": {
			segment: "AT7",
			left:    []string{"P0102 - If either AT701 or AT702 is present, then the other is required."},
			right:   []string{"IF EITHER AT701 OR AT702 IS PRESENT, THEN THE OTHER IS REQUIRED."},
			verdict: Same,
		},
		"sentence in lower case": {
			segment: "MS1",
			left:    []string{"C0201 - If MS102 is present, then MS101 is required."},
			right:   []string{"if MS102 is present, then MS101 is required"},
			verdict: Same,
		},
		"exclusion in another order": {
			segment: "AT7",
			left:    []string{"E0103 - Only one of AT701 or AT703 may be present."},
			right:   []string{"Only one AT703 or AT701 may be present."},
			verdict: Same,
		},
		"exclusion proves only exclusions": {
			segment: "B10",
			left:    []string{"If B1005 is present, then B1007 is required."},
			right:   []string{"B1001 is required.", "E0105 - Only one of B1001 or B1005 may be present."},
			verdict: Different,
			detail: "only in l: If B1005 is present, then B1007 is required; " +
				"only in r: B1001 is required | E0105 - Only one of B1001 or B1005 may be present",
		},
		"exclusion that follows from other rules": {
			segment: "B10",
			left:    []string{"E0105 - Only one of B1001 or B1005 may be present."},
			right: []string{
				"If B1005 is present, then B1006 is required.",
				"E0106 - Only one of B1001 or B1006 may be present.",
			},
			verdict: Different,
			detail:  "only in r: If B1005 is present, then B1006 is required | E0106 - Only one of B1001 or B1006 may be present",
		},
		"stated by one guide": {
			segment: "L11",
			left:    []string{"R0103 - At least one of L1101 or L1103 is required."},
			verdict: OneSide,
			detail:  "not stated in r",
		},
	} {
		t.Run(name, func(t *testing.T) {
			l, r := readings(c.segment, c.left, c.right)
			f, ok := diffSyntax(Finding{}, "l", "r", l, r)
			if !ok || f.Verdict != c.verdict || f.Detail != c.detail {
				t.Fatalf("verdict = %s, detail = %q, want %s, %q", f.Verdict, f.Detail, c.verdict, c.detail)
			}
		})
	}
}

func TestUnparsedSyntaxNotes(t *testing.T) {
	syntax := func(texts ...string) []Condition {
		out := make([]Condition, len(texts))
		for i, text := range texts {
			out[i] = Condition{Kind: "syntax", Text: text}
		}
		return out
	}
	for name, c := range map[string]struct {
		segment                         string
		left, right                     []Condition
		syntaxVerdict, conditionVerdict Verdict
		syntaxDetail, conditionDetail   string
	}{
		"rules missing from a guide with unparsed notes": {
			segment: "B10",
			left: syntax(
				"E0105 - Only one of B1001 or B1005 may be present.",
				"P0506 - If either B1005 or B1006 is present, then the other is required.",
				"R0106 - At least one of B1001 or B1006 is required.",
			),
			right: syntax(
				"B1001 is required.",
				"B1002 is required when used in Transaction Set 214.",
				"B1003 is required when used in Transaction Set 214.",
			),
			syntaxVerdict: NeedsReview,
			syntaxDetail: "only in l: E0105 - Only one of B1001 or B1005 may be present | " +
				"P0506 - If either B1005 or B1006 is present, then the other is required; " +
				"only in r: B1001 is required; unparsed syntax notes in r",
			conditionVerdict: NeedsReview,
			conditionDetail:  "unparsed syntax notes in r",
		},
		"unparsed notes in the guide that states more": {
			segment:          "B10",
			left:             syntax("B1001 is required.", "B1002 is required when used in Transaction Set 214."),
			right:            syntax("R0106 - At least one of B1001 or B1006 is required."),
			syntaxVerdict:    Different,
			syntaxDetail:     "only in l: B1001 is required",
			conditionVerdict: NeedsReview,
			conditionDetail:  "unparsed syntax notes in l",
		},
		"no parsed rule, only an unparsed note": {
			segment:          "MS1",
			left:             syntax("If MS101 and MS102 are present then MS103 is required if the country is not US."),
			right:            syntax("C0301 - If MS103 is present, then MS101 is required."),
			syntaxVerdict:    NeedsReview,
			syntaxDetail:     "only in r: C0301 - If MS103 is present, then MS101 is required; unparsed syntax notes in l",
			conditionVerdict: NeedsReview,
			conditionDetail:  "unparsed syntax notes in l",
		},
		"semantic note is not a syntax rule": {
			segment: "AT7",
			left:    syntax("C0605 - If AT706 is present, then AT705 is required."),
			right: append(syntax("If AT706 is present, then AT705 is required."),
				Condition{Kind: "semantic", Text: "If AT701 is present, AT705 is the date the status occurred."}),
			syntaxVerdict:    Same,
			conditionVerdict: OneSide,
			conditionDetail:  "not stated in l",
		},
	} {
		t.Run(name, func(t *testing.T) {
			l := readConditions(Requirement{Key: Key{Segment: c.segment}, Conditions: c.left})
			r := readConditions(Requirement{Key: Key{Segment: c.segment}, Conditions: c.right})
			if f, _ := diffSyntax(Finding{}, "l", "r", l, r); f.Verdict != c.syntaxVerdict || f.Detail != c.syntaxDetail {
				t.Errorf("syntax: verdict = %s, detail = %q, want %s, %q", f.Verdict, f.Detail, c.syntaxVerdict, c.syntaxDetail)
			}
			if f, _ := diffConditions(Finding{}, "l", "r", l, r); f.Verdict != c.conditionVerdict || f.Detail != c.conditionDetail {
				t.Errorf("condition: verdict = %s, detail = %q, want %s, %q", f.Verdict, f.Detail, c.conditionVerdict, c.conditionDetail)
			}
		})
	}
}
