import {matronHead} from './matron.mjs';

// Reuse the supervisor's exact face and ornaments in the desk insert.
const head=matronHead.slice(matronHead.indexOf('<g '),-6);
export const nap=`<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080" viewBox="0 0 1920 1080" font-family="Noto Sans CJK SC,sans-serif" font-weight="900">
<g id="wood"><rect width="1920" height="1080" fill="#512d40"/></g>
<g id="page">
 <rect x="95" width="1730" height="750" fill="#edb67e"/>
 <circle cx="399" cy="371" r="238" fill="#ffe5a4"/>
 <path d="M90 621L486 296L797 577L1080 426L1450 646L1780 311V770H90Z" fill="#a56157"/>
 <path d="M90 136H1840M90 647H1840M220 0V700M1700 0V700" stroke="#643648" stroke-width="33"/>
 <rect y="739" width="1920" height="341" fill="#905040"/>
 <path d="M891 780Q909 538 1192 552L1430 562Q1704 557 1766 810Z" fill="#873b46" stroke="#392234" stroke-width="17"/>
 <g transform="translate(1280 429) rotate(14) scale(3.94) translate(-200 -133)">
 ${head}
 <g transform="translate(22.4 44.64) scale(1.2)" stroke="#432537" stroke-linecap="round" stroke-width="3.8" fill="none">
 <path d="M120 92Q129 99 136 92M158 92Q168 99 175 92M121 81L134 79M161 79L173 81"/>
 <ellipse cx="147" cy="121" rx="6" ry="8" fill="#683040"/>
 </g></g>
 <path d="M903 829Q856 682 1000 657L1514 731Q1690 618 1777 758Q1855 915 1526 930L977 904Z" fill="#a94f50" stroke="#462439" stroke-width="18"/>
 <path d="M1488 735L1167 785Q1080 846 1170 906M1197 786Q1128 849 1210 909" fill="none" stroke="#ebad60" stroke-width="15"/>
 <g transform="rotate(-5 504 663)">
 <rect x="117" y="324" width="760" height="656" rx="22" fill="#492936"/>
 <rect x="148" y="351" width="700" height="584" rx="9" fill="#ffedbc"/>
 <path d="M204 392V895" stroke="#bf8158" stroke-width="19" stroke-dasharray="41 17"/>
 <g text-anchor="middle"><text x="523" y="595" font-size="142" fill="#492936">待批名册</text>
 <text x="523" y="812" font-size="164" fill="#ad2428">限一刻</text></g></g>
</g>
<g id="sleep" fill="#fff5cb" stroke="#492936" stroke-width="14" paint-order="stroke">
 <text x="859" y="374" font-size="100">z</text><text x="744" y="279" font-size="146">Z</text><text x="562" y="191" font-size="191">Z</text></g>
</svg>`;
