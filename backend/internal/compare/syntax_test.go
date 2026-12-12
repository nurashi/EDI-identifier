package compare

import "testing"

func syntaxPair(left, right []string) Pair {
	conditions := func(texts []string) []Condition {
		var out []Condition
		for _, t := range texts {
			out = append(out, Condition{Kind: "syntax", Text: t})
		}
		return out
	}
	return Pair{Left: Requirement{Conditions: conditions(left)}, Right: Requirement{Conditions: conditions(right)}}
}

func TestDiffSyntax(t *testing.T) {
	for name, c := range map[string]struct {
		left, right []string
		verdict     Verdict
		detail      string
	}{
		"same rule with and without its code": {
			left:    []string{"P0102 - If either L1101 or L1102 is present, then the other is required."},
			right:   []string{"If either L1101 or L1102 is present, then the other is required"},
			verdict: Same,
		},
		"pair written as two conditions": {
			left:    []string{"If either MS101 or MS102 is present, then the other is required."},
			right:   []string{"If MS101 is present, then MS102 is required.", "If MS102 is present, then MS101 is required."},
			verdict: Same,
		},
		"same condition in opposite directions": {
			left:    []string{"C0706 - If AT707 is present, then AT706 is required."},
			right:   []string{"If AT706 is present then AT707 is required."},
			verdict: Different,
			detail:  "only in l: If AT707 is present, then AT706 is required; only in r: If AT706 is present then AT707 is required",
		},
		"required element implies the weaker rule": {
			left:    []string{"C0605 - If AT706 is present, then AT705 is required."},
			right:   []string{"AT705 is required."},
			verdict: Different,
			detail:  "only in r: AT705 is required",
		},
		"implied through another element": {
			left: []string{"If MS103 is present, then MS102 is required."},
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
			left:    []string{"If MS101 is present, then at least one of MS102 or MS103 is required."},
			right:   []string{"L01020304 - If MS101 is present, then at least one of MS102, MS103 or MS104 is required."},
			verdict: Different,
			detail:  "only in l: If MS101 is present, then at least one of MS102 or MS103 is required",
		},
		"either of two written with or": {
			left:    []string{"R0103 - At least one of L1101 or L1103 is required."},
			right:   []string{"L1101 or L1103 is required."},
			verdict: Same,
		},
		"one of two after a condition written with or": {
			left:    []string{"L010203 - If MS101 is present, then at least one of MS102 or MS103 is required."},
			right:   []string{"If MS101 is present, then MS102 or MS103 is required."},
			verdict: Same,
		},
		"each of a list written with and": {
			left:    []string{"AT801, AT802, AT803, AT804 are required."},
			right:   []string{"AT801, AT802 and AT803 are required."},
			verdict: Different,
			detail:  "only in l: AT801, AT802, AT803, AT804 are required",
		},
		"either of two is weaker than one of them": {
			left:    []string{"L1101 is required."},
			right:   []string{"R0103 - At least one of L1101 or L1103 is required."},
			verdict: Different,
			detail:  "only in l: L1101 is required",
		},
		"capital letters": {
			left:    []string{"P0102 - If either AT701 or AT702 is present, then the other is required."},
			right:   []string{"IF EITHER AT701 OR AT702 IS PRESENT, THEN THE OTHER IS REQUIRED."},
			verdict: Same,
		},
		"sentence in lower case": {
			left:    []string{"C0201 - If MS102 is present, then MS101 is required."},
			right:   []string{"if MS102 is present, then MS101 is required"},
			verdict: Same,
		},
		"exclusion in another order": {
			left:    []string{"E0103 - Only one of AT701 or AT703 may be present."},
			right:   []string{"Only one AT703 or AT701 may be present."},
			verdict: Same,
		},
		"stated by one guide": {
			left:    []string{"R0103 - At least one of L1101 or L1103 is required."},
			verdict: OneSide,
			detail:  "not stated in r",
		},
	} {
		t.Run(name, func(t *testing.T) {
			f, ok := diffSyntax(Finding{}, "l", "r", syntaxPair(c.left, c.right))
			if !ok || f.Verdict != c.verdict || f.Detail != c.detail {
				t.Fatalf("verdict = %s, detail = %q, want %s, %q", f.Verdict, f.Detail, c.verdict, c.detail)
			}
		})
	}
}

func TestUnreadSyntaxNotesStayForReview(t *testing.T) {
	p := syntaxPair(
		[]string{"E0105 - Only one of B1001 or B1005 may be present."},
		[]string{"B1001 is required.", "B1002 is required when used in Transaction Set 214."},
	)
	syntax, _ := diffSyntax(Finding{}, "l", "r", p)
	if syntax.Right != "B1001 is required" {
		t.Fatalf("compared rules = %q", syntax.Right)
	}
	prose, ok := diffConditions(Finding{}, "l", "r", p)
	if !ok || prose.Verdict != OneSide || prose.Right != "[syntax] B1002 is required when used in Transaction Set 214." {
		t.Fatalf("condition finding = %+v", prose)
	}
}
