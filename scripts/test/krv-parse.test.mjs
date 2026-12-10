// The KRV importer keeps every word of a verse: only the heading, footnote marker and footnote popup go.
import assert from "node:assert/strict";
import { parseChapter } from "../content/import-krv.mjs";

const html = `<div id="tdBible1"><span><span class="number">1&nbsp;</span><font class=smallTitle>니고데모와 대화</font>바리새인 중에 <font color=blue>니고데모</font>라 하는 사람이<a class=comment href=#>1)</a><div class=D2>각주</div> 있으니 <a href="#x">유대인의</a> 관원이라</span></div></div>`;
const [[n, text, last]] = parseChapter(html, "test");
assert.equal(n, 1);
assert.equal(last, 1);
assert.equal(text, "바리새인 중에 니고데모라 하는 사람이 있으니 유대인의 관원이라");
console.log("PASS krv-parse: words kept, heading/footnote dropped");
