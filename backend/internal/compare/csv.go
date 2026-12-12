package compare

import (
	"encoding/csv"
	"io"
	"strconv"
	"strings"
)

var csvHeader = []string{
	"left_guide", "right_guide", "category", "verdict", "left_key", "right_key",
	"left", "right", "detail", "left_pages", "right_pages",
}

func WriteCSV(w io.Writer, reports []Report) error {
	out := csv.NewWriter(w)
	out.Write(csvHeader)
	for _, r := range reports {
		for _, f := range r.Findings {
			out.Write([]string{
				r.Left, r.Right, f.Category, string(f.Verdict), f.LeftKey, f.RightKey,
				f.Left, f.Right, f.Detail, PageList(f.LeftPages), PageList(f.RightPages),
			})
		}
		for _, a := range r.LeftOnly {
			out.Write([]string{
				r.Left, r.Right, "presence", "only_left", a.Key, "",
				"defined", "not defined", "", PageList(a.Pages), "",
			})
		}
		for _, a := range r.RightOnly {
			out.Write([]string{
				r.Left, r.Right, "presence", "only_right", "", a.Key,
				"not defined", "defined", "", "", PageList(a.Pages),
			})
		}
	}
	out.Flush()
	return out.Error()
}

func PageList(pages []int) string {
	s := make([]string, len(pages))
	for i, p := range pages {
		s[i] = strconv.Itoa(p)
	}
	return "p." + strings.Join(s, ",")
}
