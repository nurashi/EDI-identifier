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
	read    func(groups []string) []implication
}{
	{sentence(`(` + elements + `) (?:is|are) required`), required},
	{sentence(`At least one of (` + elements + `) is required`), atLeastOne},
	{sentence(`Only one (?:of )?(` + elements + `) may be present`), exclusive},
	{sentence(`If either (` + elements + `) (?:is|are) present,? then the others? (?:is|are) required`), paired},
	{sentence(`If (` + element + `) is present,? then (` + elements + `) (?:is|are) required`), conditional},
	{sentence(`If (` + element + `) is present,? then at least one of (` + elements + `) is required`), listConditional},
}

func sentence(pattern string) *regexp.Regexp {
	return regexp.MustCompile(`(?i)^` + pattern + `$`)
}

func names(list string) []string {
	return elementNames.FindAllString(strings.ToUpper(list), -1)
}

func required(groups []string) []implication {
	return demand(nil, groups[0])
}

func atLeastOne(groups []string) []implication {
	return []implication{{then: names(groups[0])}}
}

func exclusive(groups []string) []implication {
	all := names(groups[0])
	var out []implication
	for i, a := range all {
		for _, b := range all[i+1:] {
			out = append(out, implication{given: []string{a, b}})
		}
	}
	return out
}

func paired(groups []string) []implication {
	all := names(groups[0])
	var out []implication
	for _, a := range all {
		for _, b := range all {
			if a != b {
				out = append(out, implication{given: []string{a}, then: []string{b}})
			}
		}
	}
	return out
}

func conditional(groups []string) []implication {
	return demand(names(groups[0]), groups[1])
}

func listConditional(groups []string) []implication {
	return []implication{{given: names(groups[0]), then: names(groups[1])}}
}

func demand(given []string, list string) []implication {
	then := names(list)
	if strings.Contains(strings.ToLower(list), " or ") {
		return []implication{{given: given, then: then}}
	}
	out := make([]implication, len(then))
	for i, name := range then {
		out[i] = implication{given: given, then: []string{name}}
	}
	return out
}

func readRule(text string) (syntaxRule, bool) {
	text = strings.TrimSuffix(ruleCode.ReplaceAllString(squash(text), ""), ".")
	for _, s := range sentences {
		if m := s.pattern.FindStringSubmatch(text); m != nil {
			return syntaxRule{text: text, implications: s.read(m[1:])}, true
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
	texts := make([]string, len(rules))
	for i, r := range rules {
		texts[i] = r.text
	}
	return listed(texts)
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
