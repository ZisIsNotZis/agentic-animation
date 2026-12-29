const start='<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080" viewBox="0 0 1920 1080" font-family="Noto Sans CJK SC,sans-serif" font-weight="900">';
const repeat=(n,draw)=>Array.from({length:n},(_,i)=>draw(i)).join('');
export const office=(strike=false)=>start+`
<g id="wood">
 <rect width="1920" height="1080" fill="#573947"/>
 <rect x="245" y="42" width="1430" height="742" fill="#edb67e"/>
 <circle cx="1380" cy="276" r="138" fill="#ffe5a4"/>
 <path d="M240 510L475 282L597 362L707 318L933 513L1179 343L1370 443L1520 351L1682 504V748H240Z" fill="#ba7461"/>
 <path d="M240 588L430 426L866 639L1200 475L1440 591L1682 453V748H240Z" fill="#85505a"/>
 ${repeat(11,i=>`<path d="M${260+i*140} 30V712" stroke="#593c44" stroke-width="19"/>`)}
 <path d="M235 171H1685M235 578H1685M240 707H1680" stroke="#543642" stroke-width="28"/>
 ${[0,1680].map(x=>`<g transform="translate(${x} 0)">
   ${repeat(5,i=>`<g transform="translate(0 ${132*i+30})"><rect x="10" width="220" height="119" fill="#352737"/>
     ${repeat(5,j=>`<rect x="34" y="${16+j*18}" width="172" height="17" rx="3" fill="${j%2?'#847269':'#ca9561'}" stroke="#43333b" stroke-width="3"/>`)}
     <rect x="99" y="9" width="40" height="97" fill="#ffe5aa"/></g>`)}
 </g>`).join('')}
 <g transform="translate(960 43)" text-anchor="middle">
  <rect x="-648" width="1296" height="175" rx="12" fill="#452536" stroke="#dda755" stroke-width="10"/>
  <text x="-284" y="120" font-size="99" fill="#ffebbe">${strike?'考核名册':'限一刻批完'}</text>
  <path d="M26 32V139" stroke="#dda755" stroke-width="5"/>
  <text x="323" y="120" font-size="110" fill="#ffd167">${strike?'限一刻批完':'超时扣俸'}</text>
 </g>
</g>
<g id="floor"><rect y="744" width="1920" height="336" fill="#a16b59"/>
 ${repeat(9,i=>`<path d="M${480+i*120} 744L${-310+i*318} 1080" stroke="#84564c" stroke-width="5"/>`)}
 <path id="standing" data-support-top="870" d="M0 745H1920M0 870H1920M0 953H1920" stroke="#714749" stroke-width="7"/>
</g></svg>`;

export const ruling=(marked=true,enforce=false,brush=false)=>start+`
<g id="wood"><rect width="1920" height="1080" fill="#6d403b"/></g>
<g id="page" text-anchor="middle">
 <rect width="1920" height="1080" fill="#75453b"/>
 ${repeat(8,i=>`<path d="M0 ${i*147}H1920" stroke="#543437" stroke-width="8"/>`)}
 <g transform="rotate(-3 960 520)">
 <rect x="244" y="115" width="1460" height="896" rx="18" fill="#472933"/>
 <rect x="228" y="89" width="1460" height="896" rx="18" fill="#ffebba"/>
 <rect x="263" y="124" width="1390" height="826" fill="none" stroke="#ae8050" stroke-width="6"/>
 <g fill="#492936"><text x="960" y="324" font-size="132">本 月 俸 禄</text>
 <path d="M310 407H1610M310 677H1610" stroke="#ae8050" stroke-width="6"/>
 <text x="560" y="598" font-size="149">长老</text>
 <text x="1140" y="593" font-size="140">百两</text></g>
 ${marked?`<path d="M928 585L1351 485M953 494L1340 603" stroke="#bd3629" stroke-width="26" stroke-linecap="round"/>
 <text x="1480" y="590" font-size="152" fill="#b82b27">零</text>
 <text x="960" y="856" font-size="116" fill="#b82b27">${brush?'超时三刻，依规停俸':enforce?'批阅超时，依规停俸':'长老批阅超时'}</text>`:''}
 </g>
</g></svg>`;

// Match the rolled edges and diamond seal of the held register.
export const deadline=(brush=false)=>start+`
<g id="wood"><rect width="1920" height="1080" fill="#75453b"/></g>
<g id="page" text-anchor="middle">
 <rect width="1920" height="1080" fill="#75453b"/>
 ${repeat(8,i=>`<path d="M0 ${i*147}H1920" stroke="#543437" stroke-width="8"/>`)}
 <g transform="rotate(-3 960 520)">
  <g stroke="#352336" stroke-width="16" stroke-linejoin="round">
   <rect x="314" y="175" width="1310" height="798" rx="90" fill="#472933"/>
   <path d="M355 270Q189 259 189 419T355 562M1578 185Q1747 185 1747 358T1578 525" fill="#e7be83"/>
   <path d="M355 257Q355 141 469 141H1578V902H469Q355 902 355 786Z" fill="#fff0cc"/>
  </g>
  <path d="M461 520H1474M461 787H1474" stroke="#ae7657" stroke-width="9"/>
  <text x="960" y="440" font-size="226" fill="#492936">待批名册</text>
  <text x="960" y="716" font-size="${brush?126:159}" fill="#a52729">${brush?'长老亲批 · 限一刻':'限一刻批完'}</text>
  <path d="M960 796L1047 883L960 970L873 883Z" fill="#bd3629" stroke="#352336" stroke-width="15"/>
 </g>
</g></svg>`;

// Extreme close-up. The streak extends beyond the left edge throughout the sweep.
export const stroke=()=>start+`
<g id="wood"><rect width="1920" height="1080" fill="#6d403b"/></g>
<g id="page">
  <rect width="1920" height="1080" fill="#ffebba"/>
  <!-- Tight window across the right edge of the first character and the next radical. -->
  <g fill="#492936" transform="rotate(-3 960 520)">
    <path d="M-120 406H484V558H-120ZM392 -200H563V1240H392Z"/>
    <path d="M898 16H2070V182H1074V1240H898ZM1296 -210H1452V321Q1452 726 1164 943L1074 789Q1296 608 1296 311Z"/>
    <path d="M1404 409Q1573 567 1682 790L1548 904Q1469 702 1320 555ZM1853 -200H2010V334Q2006 740 1786 949L1672 816Q1853 626 1853 321Z"/>
  </g>
</g>
<g id="brush">
  <path d="M-2500 489H-130Q-30 488 24 524L12 576Q-36 599 -144 597H-2500Z" fill="#b92720"/>
  <path d="M-2500 610H-38M-2500 478H-174" stroke="#c13725" stroke-width="9"/>
  <g transform="rotate(24 0 534)">
    <path d="M-5 250L-7 -280H156L139 264Z" fill="#9b4923" stroke="#321f26" stroke-width="15"/>
    <path d="M26 -280L24 210" stroke="#efad54" stroke-width="21"/>
    <path d="M-8 86H154V123H-8ZM-9 152H152V260H-9Z" fill="#342031"/>
    <path d="M-6 174H148" stroke="#f9bc54" stroke-width="12"/>
    <path d="M-8 265Q-74 359 -28 437Q-8 518 -93 550Q126 547 151 389Q161 321 139 265Z" fill="#42232d"/>
    <path d="M-36 401L-5 458L6 373L28 436L81 364L60 449L141 389Q100 549 -93 550Q-11 502 -36 401Z" fill="#ad201c"/>
    <path d="M14 290Q-13 341 3 367M103 287Q141 353 83 421" stroke="#bd8368" stroke-width="10" fill="none"/>
  </g>
</g></svg>`;
