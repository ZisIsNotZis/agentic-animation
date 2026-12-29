// Front rig in the same local face coordinates as the student's mouth set.
// Keep the middle of the face clear for brows, gaze, visemes and tears.
export const matronHead=`<svg xmlns="http://www.w3.org/2000/svg" width="400" height="720" viewBox="0 0 400 720">
<g transform="translate(22.4 44.64) scale(1.2)" stroke-linecap="round" stroke-linejoin="round" stroke="#45333b" stroke-width="1.9">
  <path d="M133 129L161 131 166 170Q146 188 125 168Z" fill="#c79878"/>
  <path d="M119 160L146 176L173 160L166 181L146 189L124 181Z" fill="#532b43"/>
  <path d="M119 160L146 176L173 160M124 168L146 182L169 168" stroke="#e4b262" fill="none"/>
  <g id="silver-bun">
    <path d="M113 38Q97 19 118 4Q137 -8 160 1Q191 4 180 37Z" fill="#bcb4ab"/>
    <path d="M121 26Q115 11 136 4M132 26Q129 10 151 5M145 28Q147 14 168 9" stroke="#fff1cf" fill="none"/>
    <path d="M82 43L209 10L210 15L86 46Z" fill="#e9b85a"/>
    <path d="M106 108Q81 62 108 34Q144 7 183 34Q211 62 189 108L184 152L167 131L119 132L106 155Z" fill="#bcb4ab"/>
    <path d="M111 77Q116 42 150 40Q181 39 185 78L182 108Q175 135 147 144Q121 137 112 109Z" fill="#efc29c"/>
    <path d="M112 96Q96 86 105 105L114 112M184 96Q200 86 192 105L181 112" fill="#d9a680"/>
    <path d="M112 96Q102 77 105 59Q108 31 150 28Q193 27 191 69L183 97L178 70Q159 68 143 48Q137 60 116 72Z" fill="#eee6d7"/>
    <path d="M109 65Q132 51 137 38M113 51Q122 40 133 37M151 39Q161 56 180 62M160 37Q171 43 183 55" stroke="#baa99e" fill="none"/>
    <path d="M117 34Q141 16 177 32L170 18L156 22L144 11L132 22L118 18Z" fill="#ffcf68"/>
    <path d="M144 17L152 26L144 39L136 26Z" fill="#b52945"/>
    <path d="M144 55Q135 48 144 43Q152 48 144 55Z" fill="#b93241" stroke="none"/>
    <g fill="#cf4647">
      <path d="M193 26Q170 33 177 17Q164 6 181 5Q187 -9 196 4Q213 0 205 16Q214 31 193 26Z"/>
      <circle cx="192" cy="14" r="6" fill="#ffdc77"/>
    </g>
  </g>
  <g fill="none" stroke="#af705b" stroke-width="1.5">
    <path d="M146 96L142 108L149 110M117 93L121 96M177 93L173 96M131 114L128 121M164 114L167 121"/>
  </g>
  <path d="M115 101Q123 96 131 103M163 103Q172 96 180 101" fill="none" stroke="#d97866" opacity=".45" stroke-width="4"/>
  ${[106,191].map(x=>`<g transform="translate(${x} 107)">
    <path d="M0 0V24" stroke="#e1ab50" stroke-width="4"/>
    <circle r="4" fill="#ffdb70"/>
    <path d="M0 12Q-15 32 0 34Q15 32 0 12Z" fill="#43877e"/>
    <path d="M-2 24L-3 28" stroke="#fff2ce"/>
  </g>`).join('')}
</g></svg>`;
