package compare

import "slices"

type Value struct {
	Level         string   `json:"level,omitempty"`
	Label         string   `json:"label,omitempty"`
	Codes         []string `json:"codes,omitempty"`
	AllCodes      bool     `json:"all_codes,omitempty"`
	StandardTotal int      `json:"standard_total,omitempty"`
	Reference     string   `json:"reference,omitempty"`
	MaxUse        int      `json:"max_use,omitempty"`
	LoopRepeat    int      `json:"loop_repeat,omitempty"`
	Rules         []string `json:"rules,omitempty"`
	Unshared      []string `json:"unshared,omitempty"`
}

func withValues(f Finding, l, r Guide, p Pair, lc, rc reading) Finding {
	f.LeftValue, f.RightValue = values(f.Category, l, r, p, lc, rc)
	if f.Verdict == OneSide {
		f.StatedBy = statedBy(f.LeftValue, f.RightValue)
	}
	return f
}

func values(category string, l, r Guide, p Pair, lc, rc reading) (Value, Value) {
	switch category {
	case "usage":
		return usageValue(p.Left.Usage), usageValue(p.Right.Usage)
	case "codes":
		lc, rc := resolveCodes(l, p.Left), resolveCodes(r, p.Right)
		return codeValue(lc, rc, p.Left.Codes), codeValue(rc, lc, p.Right.Codes)
	case "repetition":
		return limitValue(p.Left), limitValue(p.Right)
	case "syntax":
		return ruleValue(lc.rules, rc.rules), ruleValue(rc.rules, lc.rules)
	case "condition":
		return noteValue(lc.notes, rc.notes), noteValue(rc.notes, lc.notes)
	}
	return Value{}, Value{}
}

func usageValue(u Usage) Value {
	if u.Declared == "unknown" {
		return Value{}
	}
	return Value{Level: u.Declared, Label: u.DeclaredLabel}
}

func codeValue(own, other codeSet, codes *Codes) Value {
	v := Value{Codes: own.values, AllCodes: own.all, StandardTotal: own.total}
	if codes != nil && codes.Mode == "reference" {
		v.Reference = codes.Ref
	}
	if own.values != nil && other.values != nil {
		v.Unshared = without(own.values, other.values)
	}
	return v
}

func limitValue(r Requirement) Value {
	return Value{MaxUse: r.MaxUse, LoopRepeat: r.LoopRepeat}
}

func ruleValue(own, other []syntaxRule) Value {
	v := Value{Unshared: notImplied(own, other)}
	for _, r := range own {
		if !slices.Contains(v.Rules, r.text) {
			v.Rules = append(v.Rules, r.text)
		}
	}
	return v
}

func noteValue(own, other []Condition) Value {
	shared := conditionSet(other)
	var v Value
	for _, c := range own {
		if slices.Contains(v.Rules, c.Text) {
			continue
		}
		v.Rules = append(v.Rules, c.Text)
		if !slices.Contains(shared, conditionKey(c)) {
			v.Unshared = append(v.Unshared, c.Text)
		}
	}
	return v
}

func statedBy(l, r Value) string {
	ls, rs := l.stated(), r.stated()
	var left, right bool
	for i := range ls {
		left = left || ls[i] && !rs[i]
		right = right || rs[i] && !ls[i]
	}
	switch {
	case left && right:
		return "both"
	case left:
		return "left"
	case right:
		return "right"
	}
	return ""
}

func (v Value) stated() [5]bool {
	return [5]bool{v.Level != "", v.Codes != nil || v.AllCodes, v.MaxUse > 0, v.LoopRepeat > 0, len(v.Rules) > 0}
}
