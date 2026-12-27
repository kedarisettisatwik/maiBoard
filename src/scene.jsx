/* The planning wall in greys, drawn here so its parts can move: slips get pinned, the chart grows, the bell rings. */
const C = { y: '#f5f5f5', t: '#5c5c5c', b: '#8f8f8f', p: '#c4c4c4', w: '#e6e6e6', i: '#111111', c: '#3a3a3a' };
const ROWS = ['ctb', 'yptc', 'bcyp', 'pyt'];
const Person = ({ x, y, s = 1, flip, skin, hair, top, legs, bun, d }) => <g transform={`translate(${x} ${y}) scale(${flip ? -s : s} ${s})`}>
  <path fill={legs} d="M-24 -100H24L28 -8H6L0 -72L-6 -8H-28Z" /><path fill={C.w} d="M-32 -8H-4V2H-38Q-38 -8 -32 -8ZM4 -8H32Q38 -8 38 2H4Z" />
  <path fill={skin} d="M-9 -196H9V-170H-9Z" /><path fill={top} d="M-20 -180Q0 -172 20 -180Q34 -176 34 -160L28 -92H-28L-34 -160Q-34 -176 -20 -180Z" />
  <circle cx="2" cy="-216" r="27" fill={skin} /><path fill={hair} d="M-28 -206Q-34 -250 2 -250Q30 -250 30 -226Q12 -222 2 -234Q-8 -222 -14 -204Q-22 -192 -28 -206Z" />{bun && <circle cx="-14" cy="-252" r="14" fill={hair} />}
  <circle cx="17" cy="-216" r="3" fill={C.i} /><path d="M12 -205Q17 -200 22 -205" fill="none" stroke={C.i} stroke-width="2.500" stroke-linecap="round" />
  <g class="arm" style={{ animationDelay: d }}><path d="M22 -164L66 -206" stroke={top} stroke-width="20" stroke-linecap="round" /><circle cx="73" cy="-213" r="10" fill={skin} /></g>
  <path d="M-26 -164L-38 -112" stroke={top} stroke-width="18" stroke-linecap="round" /><circle cx="-39" cy="-103" r="9" fill={skin} /></g>;
const Ladder = ({ x }) => <g transform={`translate(${x} 0)`} stroke="#6b6b6b" stroke-width="10" stroke-linecap="round" fill="none"><path d="M-34 556L-62 736M34 556L62 736" /><path d="M-38 580H38M-45 626H45M-52 672H52M-58 712H58" stroke-width="8" /></g>;

export const Scene = ({ class: k = '' }) => <svg class={`scene ${k}`} viewBox="-140 0 1420 800" preserveAspectRatio="xMaxYMax slice" aria-hidden="true">
  <path class="floor" d="M-140 716H1280V800H-140Z" />
  <g class="paper">{['M560 230V170H596V230Z', 'M606 230V140H642V230Z', 'M652 230V112H688V230Z', 'M698 230V72H734V230Z'].map((d, i) => <path class="col" style={{ '--i': i }} d={d} fill={[C.b, C.t, C.y, C.p][i]} />)}<path d="M548 230H746V246H548Z" fill={C.w} /></g>
  <g class="paper hang"><path d="M800 84H950Q958 84 958 92V240Q958 248 950 248H800Q792 248 792 240V92Q792 84 800 84Z" fill={C.w} /><path d="M800 84H950Q958 84 958 92V124H792V92Q792 84 800 84Z" fill={C.p} />
    {Array.from({ length: 12 }, (_, i) => <rect x={808 + (i % 4) * 36} y={138 + Math.floor(i / 4) * 34} width="26" height="24" rx="3" fill={i === 6 ? C.t : '#bdbdbd'} />)}<path d="M826 72V98M924 72V98" stroke={C.b} stroke-width="8" stroke-linecap="round" /></g>
  <g class="paper bellp"><path d="M1060 96Q1096 96 1100 150Q1102 186 1120 200H1000Q1018 186 1020 150Q1024 96 1060 96Z" fill={C.y} /><circle cx="1060" cy="92" r="9" fill={C.y} /><path d="M1044 208A16 16 0 0 0 1076 208Z" fill={C.c} /></g>
  <g class="paper tickp"><circle cx="1184" cy="160" r="46" fill={C.t} /><path d="M1162 162L1178 178L1208 144" fill="none" stroke={C.w} stroke-width="13" stroke-linecap="round" stroke-linejoin="round" /></g>
  {ROWS.map((r, j) => <g class="paper">{[...r].map((c, i) => <rect class="sl" style={{ '--i': j * 3 + i }} x={560 + i * 166 + (j % 2 ? 0 : (i > 0) * 20)} y={290 + j * 66} width={j % 2 ? 150 : i ? 150 : 170} height="50" rx="5" fill={C[c]} />)}</g>)}
  <g class="paper fly"><rect x="726" y="488" width="150" height="50" rx="5" fill={C.b} /></g>
  <Ladder x={490} /><Ladder x={1206} />
  <g class="paper"><Person x={490} y={580} skin="#7d7d7d" hair="#2a2a2a" top={C.y} legs={C.b} d="0s" /><Person x={1206} y={580} flip skin="#d9d9d9" hair="#4a4a4a" top={C.p} legs={C.t} bun d="-1.200s" />
    <Person x={650} y={752} s={.96} skin="#bfbfbf" hair="#333333" top={C.t} legs={C.c} d="-.6s" /><Person x={1000} y={752} flip skin="#6a6a6a" hair="#242424" top={C.b} legs={C.w} d="-1.8s" /></g>
  <g class="paper" transform="translate(-40 0)"><path d="M812 744L826 690H892L906 744Z" fill={C.w} /><g class="leaf"><path d="M858 692Q820 640 838 590Q872 630 862 692ZM860 692Q860 620 902 606Q910 660 866 692ZM856 692Q800 680 792 636Q840 640 860 688Z" fill={C.t} /></g></g></svg>;
