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
	element = `[A-Z][A-Z0-9]{1,2}[0-9]{2}`
	list    = element + `(?:(?:,? (?:or|and) |, )` + element + `)*`
	allList = element + `(?:(?:,? and |, )` + element + `)*`
	anyList = element + `(?:, ` + element + `)*,? or ` + element
)

var (
	ruleCode     = regexp.MustCompile(`^([PRECL])((?:[0-9]{2}){2,})(?:\s*[-:]\s*|$)`)
	elementNames = regexp.MustCompile(element)
)

type reader func(lists [][]string) []implication

var sentences = []struct {
	pattern *regexp.Regexp
	read    reader
}{
	{sentence(`(` + allList + `) (?:is|are) required`), required},
	{sentence(`(` + anyList + `) (?:is|are) required`), atLeastOne},
	{sentence(`At least one of (` + list + `) is required`), atLeastOne},
	{sentence(`Only one (?:of )?(` + list + `) may be present`), exclusive},
	{sentence(`If either (` + list + `) (?:is|are) present,? then the others? (?:is|are) required`), paired},
	{sentence(`If (` + element + `) is present,? then (` + allList + `) (?:is|are) required`), conditional},
	{sentence(`If (` + element + `) is present,? then (` + anyList + `) (?:is|are) required`), listConditional},
	{sentence(`If (` + element + `) is present,? then at least one of (` + list + `) is required`), listConditional},
}

var codeReaders = map[string]reader{
	"P": paired,
	"R": atLeastOne,
	"E": exclusive,
	"C": conditional,
	"L": listConditional,
}

func sentence(pattern string) *regexp.Regexp {
	return regexp.MustCompile(`(?i)^` + pattern + `$`)
}

func required(lists [][]string) []implication {
	return conditional([][]string{nil, lists[0]})
}

func atLeastOne(lists [][]string) []implication {
	return []implication{{then: lists[0]}}
}

func exclusive(lists [][]string) []implication {
	var out []implication
	for i, a := range lists[0] {
		for _, b := range lists[0][i+1:] {
			out = append(out, implication{given: []string{a, b}})
		}
	}
	return out
}

func paired(lists [][]string) []implication {
	var out []implication
	for _, a := range lists[0] {
		for _, b := range lists[0] {
			if a != b {
				out = append(out, implication{given: []string{a}, then: []string{b}})
			}
		}
	}
	return out
}

func conditional(lists [][]string) []implication {
	out := make([]implication, len(lists[1]))
	for i, name := range lists[1] {
		out[i] = implication{given: lists[0], then: []string{name}}
	}
	return out
}

func listConditional(lists [][]string) []implication {
	return []implication{{given: lists[0], then: lists[1]}}
}

func readRule(segment, text string) (syntaxRule, bool) {
	text = strings.TrimSuffix(squash(text), ".")
	if m := ruleCode.FindStringSubmatch(text); m != nil {
		return syntaxRule{text: text, implications: readCode(segment, m[1], m[2])}, true
	}
	for _, s := range sentences {
		if m := s.pattern.FindStringSubmatch(text); m != nil {
			lists := make([][]string, len(m)-1)
			for i, group := range m[1:] {
				lists[i] = elementNames.FindAllString(strings.ToUpper(group), -1)
			}
			return syntaxRule{text: text, implications: s.read(lists)}, true
		}
	}
	return syntaxRule{}, false
}

func readCode(segment, letter, digits string) []implication {
	var all []string
	for i := 0; i < len(digits); i += 2 {
		all = append(all, segment+digits[i:i+2])
	}
	lists := [][]string{all}
	if letter == "C" || letter == "L" {
		lists = [][]string{all[:1], all[1:]}
	}
	return codeReaders[letter](lists)
}

func splitConditions(segment string, conditions []Condition) (rules []syntaxRule, prose []Condition) {
	for _, c := range conditions {
		if c.Kind == "syntax" {
			if rule, ok := readRule(segment, c.Text); ok {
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
			if known.proves(i) {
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

func (known implication) proves(i implication) bool {
	if len(known.then) == 0 {
		return len(i.then) == 0
	}
	return containsAll(i.then, known.then)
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
	l, _ := splitConditions(p.Left.Key.Segment, p.Left.Conditions)
	r, _ := splitConditions(p.Right.Key.Segment, p.Right.Conditions)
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
