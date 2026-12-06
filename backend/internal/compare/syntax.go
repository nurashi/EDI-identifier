package compare

import (
	"regexp"
	"slices"
	"strings"
)

type implication struct {
	given []string
	then  []string
}

type syntaxRule struct {
	text         string
	implications []implication
}

const (
	element  = `[A-Z][A-Z0-9]{1,2}[0-9]{2}`
	elements = element + `(?:(?:,? (?:or|and) |, )` + element + `)*`
)

var (
	ruleCode     = regexp.MustCompile(`^[PRECL][0-9]{4,} - `)
	elementNames = regexp.MustCompile(element)
)

var sentences = []struct {
	pattern *regexp.Regexp
	read    func(first, second []string) []implication
}{
	{regexp.MustCompile(`^(` + elements + `) (?:is|are) required$`), eachRequired},
	{regexp.MustCompile(`^At least one of (` + elements + `) is required$`), anyRequired},
	{regexp.MustCompile(`^Only one (?:of )?(` + elements + `) may be present$`), exclusive},
	{regexp.MustCompile(`^If either (` + elements + `) (?:is|are) present,? then the others? (?:is|are) required$`), paired},
	{regexp.MustCompile(`^If (` + element + `) is present,? then (` + elements + `) (?:is|are) required$`), conditional},
	{regexp.MustCompile(`^If (` + element + `) is present,? then at least one of (` + elements + `) is required$`), listConditional},
}

func eachRequired(names, _ []string) []implication {
	return conditional(nil, names)
}

func anyRequired(names, _ []string) []implication {
	return listConditional(nil, names)
}

func exclusive(names, _ []string) []implication {
	var out []implication
	for i, a := range names {
		for _, b := range names[i+1:] {
			out = append(out, implication{given: []string{a, b}})
		}
	}
	return out
}

func paired(names, _ []string) []implication {
	var out []implication
	for _, a := range names {
		for _, b := range names {
			if a != b {
				out = append(out, implication{given: []string{a}, then: []string{b}})
			}
		}
	}
	return out
}

func conditional(given, names []string) []implication {
	out := make([]implication, len(names))
	for i, name := range names {
		out[i] = implication{given: given, then: []string{name}}
	}
	return out
}

func listConditional(given, names []string) []implication {
	return []implication{{given: given, then: names}}
}

func readRule(text string) (syntaxRule, bool) {
	text = strings.TrimSuffix(ruleCode.ReplaceAllString(squash(text), ""), ".")
	for _, s := range sentences {
		if m := s.pattern.FindStringSubmatch(text); m != nil {
			var lists [2][]string
			for i, group := range m[1:] {
				lists[i] = elementNames.FindAllString(group, -1)
			}
			return syntaxRule{text: text, implications: s.read(lists[0], lists[1])}, true
		}
	}
	return syntaxRule{}, false
}

func splitConditions(conditions []Condition) (rules []syntaxRule, prose []Condition) {
	for _, c := range conditions {
		if c.Kind == "syntax" {
			if rule, ok := readRule(c.Text); ok {
				rules = append(rules, rule)
				continue
			}
		}
		prose = append(prose, c)
	}
	return rules, prose
}

func (i implication) follows(from []implication) bool {
	present := slices.Clone(i.given)
	for grown := true; grown; {
		grown = false
		for _, known := range from {
			if !containsAll(present, known.given) {
				continue
			}
			if containsAll(i.then, known.then) {
				return true
			}
			if len(known.then) == 1 && !slices.Contains(present, known.then[0]) {
				present = append(present, known.then[0])
				grown = true
			}
		}
	}
	return false
}

func containsAll(set, subset []string) bool {
	for _, v := range subset {
		if !slices.Contains(set, v) {
			return false
		}
	}
	return true
}

func notImplied(rules, by []syntaxRule) []string {
	var known []implication
	for _, r := range by {
		known = append(known, r.implications...)
	}
	var texts []string
	for _, r := range rules {
		if slices.ContainsFunc(r.implications, func(i implication) bool { return !i.follows(known) }) {
			texts = append(texts, r.text)
		}
	}
	return texts
}

func ruleText(rules []syntaxRule) string {
	if len(rules) == 0 {
		return "not stated"
	}
	texts := make([]string, len(rules))
	for i, r := range rules {
		texts[i] = r.text
	}
	return strings.Join(texts, " | ")
}

func diffSyntax(f Finding, lid, rid string, p Pair) (Finding, bool) {
	f.Category = "syntax"
	l, _ := splitConditions(p.Left.Conditions)
	r, _ := splitConditions(p.Right.Conditions)
	f.Left, f.Right = ruleText(l), ruleText(r)
	switch {
	case len(l) == 0 && len(r) == 0:
		return f, false
	case len(l) == 0:
		f.Verdict, f.Detail = OneSide, notStatedIn(lid)
	case len(r) == 0:
		f.Verdict, f.Detail = OneSide, notStatedIn(rid)
	default:
		f.Detail = onlyIn(lid, rid, strings.Join(notImplied(l, r), " | "), strings.Join(notImplied(r, l), " | "))
		f.Verdict = Different
		if f.Detail == "" {
			f.Verdict = Same
		}
	}
	return f, true
}
