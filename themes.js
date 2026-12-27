/* Valg af tema. Gemmes kun på denne enhed, så I kan have hver jeres. */
(()=>{
const THEMES=[["", "Emalje", ["#e9eef3", "#14684f", "#e0492f", "#2448b8", "#e9eef3"]], ["glas", "Glas", ["#0d86c4", "linear-gradient(150deg,#1b7f9e,#168a72 50%,#7ed36a)", "linear-gradient(150deg,#b88a50,#e98a14 50%,#ffd24a)", "linear-gradient(150deg,#2a86c9,#0a73d6 55%,#48aaf0)", "#0d86c4"]], ["frisk", "Frisk", ["#eef4df", "#cfe6a8", "#f6c3b4", "#dcecc0", "#eef4df"]], ["salvie", "Salvie", ["#f0ead8", "#dfe6cf", "#e9e3c4", "#d6e2d0", "#f0ead8"]], ["tegnet", "Tegnet", ["#fff7e6", "#1459b3", "#e4772e", "#2a7bd1", "#fff7e6"]], ["koekken", "Køkkenbord", ["#a9713d", "#fbf5e8", "#fbf5e8", "#fbf5e8", "#a9713d"]], ["vinter", "Vinter", ["#6aa6e8", "#2f74d0", "#3b83dc", "#2a66be", "#6aa6e8"]], ["solnedgang", "Solnedgang", ["#a04c8c", "#5b3b96cc", "#a8487acc", "#d8663acc", "#a04c8c"]], ["neon", "Neon", ["#0d0f30", "#38e1ff", "#ff5fe0", "#3d8bff", "#0d0f30"]], ["tavle", "Tavle", ["#2b3034", "#4a5258", "#4a5258", "#4a5258", "#2b3034"]], ["skifer", "Skifer", ["#27292b", "#3f6b36", "#9c3527", "#4a5660", "#27292b"]], ["guld", "Guld", ["#14110e", "#e6c15c", "#c9a13f", "#a9842c", "#14110e"]], ["marmor", "Marmor", ["#efece7", "#ffffff", "#ffffff", "#c9a45c", "#efece7"]], ["smaragd", "Smaragd", ["#0a3327", "#14573f", "#14573f", "#d9b864", "#0a3327"]], ["valnoed", "Valnød", ["#3d2416", "#4d5a3a", "#8a3f26", "#35485a", "#2a180e"]], ["galakse", "Galakse", ["#0b0d24", "#4230a8", "#8a2f8f", "#1c5c9e", "#0b0d24"]], ["retro", "Retro 70’er", ["#f2c879", "#5c6b2a", "#b8461f", "#d98a1f", "#f7e7c4"]], ["slik", "Slikbutik", ["#ffe3f0", "#7ddbae", "#ff8fbb", "#85ccfb", "#ffe3f0"]], ["hav", "Havbund", ["#1c8fb5", "#12877f", "#d4604a", "#1c6fb0", "#0b4f7a"]], ["jul", "Julehygge", ["#8e1420", "#1d7044", "#c42b37", "#f6c651", "#8e1420"]], ["synth", "Synthwave", ["#4a1670", "#38e1ff", "#ff3d9a", "#ffe36e", "#170a33"]], ["popart", "Pop art", ["#ffdd33", "#17a35a", "#e8213b", "#1f5ce0", "#ffdd33"]]];
const KEY='voresmad-theme';
let current=document.documentElement.dataset.theme||'';
function apply(k,bar){
  current=k;
  if(k)document.documentElement.dataset.theme=k;else delete document.documentElement.dataset.theme;
  document.querySelector('meta[name=theme-color]').content=bar;
  try{localStorage.setItem(KEY,k)}catch(e){}
  document.querySelectorAll('.swatch').forEach(b=>b.setAttribute('aria-pressed',b.dataset.k===k));
}
THEMES.forEach(([k,name,[bg,a,b,c,bar]])=>{
  const s=el('button','swatch');s.type='button';s.dataset.k=k;
  const prev=el('i');prev.style.background=bg;
  [a,b,c].forEach(col=>{const x=el('b');x.style.background=col;prev.append(x)});
  s.append(prev,name);s.onclick=()=>apply(k,bar);$('#themes').append(s);
});
const found=THEMES.find(t=>t[0]===current);
apply(found?current:'',(found||THEMES[0])[2][4]);
$('#themeBtn').onclick=()=>$('#themeDlg').showModal();
})();
