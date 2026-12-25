"use strict";

const $ = id => document.getElementById(id);
const {topics, sessions} = JSON.parse($("payload").textContent);
const selected = new Set();
const columns = {
  day:"Day", time:"Time", title:"Session", tags:"Topics",
  attendees:"Agenda adds", attention_ratio:"Adjusted interest"
};
const measures = {
  attention_ratio: {
    min:.5, max:1.75, base:1, ticks:[.5,1,1.75],
    help:"1.00× is the day and time baseline. A topic at 1.30× typically drew 30% more interest on the agenda adds + 1 scale."
  },
  sessions:{max:100, help:"Count each session once per topic. A session can appear under several topics."},
  attendees:{max:16000, help:"Total Whova agenda adds across sessions tagged with each topic. One person can add multiple sessions."},
  median:{max:180, help:"The middle number of agenda adds per session within each topic. An unusually popular session has little influence on this measure."},
  none:{help:"All dots have the same size. Look for nearby topics, then check whether they share any sessions."}
};
let mapWidth;
let view = "rank", previous = "rank";
let sortKey = "attention_ratio", descending = true;
const measure = () => $("sizeBy").value;
const format = v => v.toLocaleString("en-US");
const ratio = v => v.toFixed(2) + "×";
const tone = v => ratio(v) === "1.00×" ? "" : v > 1 ? "up" : "down";
const value = t => measure() === "attention_ratio" ? ratio(t.attention_ratio) :
  measure() === "none" ? "" : format(t[measure()]);
const count = n => n + (n === 1 ? " session" : " sessions");
const escapeText = text => text.replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");
const topicInfo = t => `${t.name} · ${count(t.sessions)} · ${format(t.attendees)} adds · median ${t.median} adds · median log residual ${t.residual.toFixed(3)} · adjusted interest ${ratio(t.attention_ratio)}`;
const tags = session => session.tags.map(t => selected.has(t) ? "<b>"+t+"</b>" : t).join(" · ");
const orderedTopics = () => [...topics].sort((a,b) => measure() === "none"
  ? a.name.localeCompare(b.name) : b[measure()] - a[measure()]);

function matching() {
  const query = $("searchBox").value.trim().toLowerCase();
  const names = [...selected];
  return sessions.filter(s => s.title.toLowerCase().includes(query) && names.every(t => s.tags.includes(t)));
}

function sortValue(s,key) {
  if (key === "day") return ["Thu","Fri","Sat"].indexOf(s.day);
  if (key === "time") return Number(s.time.replace(":",""));
  if (key === "tags") return s.tags.join(", ");
  return s[key];
}

function sortedRows(rows) {
  return [...rows].sort((a,b) => {
    const x = sortValue(a,sortKey), y = sortValue(b,sortKey);
    const diff = typeof x === "string" ? x.localeCompare(y,"en") : x-y;
    return (descending ? -diff : diff) || sortValue(a,"day")-sortValue(b,"day") || sortValue(a,"time")-sortValue(b,"time");
  });
}

function updateResults() {
  const rows = matching();
  const query = $("searchBox").value.trim();
  $("active").hidden = !selected.size && !query;
  $("pills").replaceChildren();
  function pill(text, remove) {
    const b = document.createElement("button");
    b.textContent = text + " ×";
    b.setAttribute("aria-label","Remove "+text);
    b.onclick = () => {
      remove();
      updateResults();
      ($("pills").firstElementChild || (view === "table" ? $("pick") : $("sizeBy"))).focus();
    };
    $("pills").append(b);
  }
  selected.forEach(t => pill(t, () => selected.delete(t)));
  if (query) pill("Title contains “"+query+"”", () => $("searchBox").value = "");
  document.querySelectorAll("[data-topic]").forEach(b => b.setAttribute("aria-pressed",selected.has(b.dataset.topic)));
  document.querySelectorAll("#choices input").forEach(c => c.checked = selected.has(c.value));
  $("count").textContent = count(rows.length);
  $("done").textContent = "Show "+count(rows.length);
  $("download").disabled = !rows.length;
  if (view === "table") return renderTable(rows);
  const sideKey = $("preview-order").value;

  $("side-intro").textContent = rows.length ? "" : "No matches. Remove a topic or clear the search.";
  $("side-list").innerHTML = [...rows].sort((a,b) => b[sideKey]-a[sideKey]).map(s =>
    `<article class="session">
      <h3>${escapeText(s.title)}</h3>
      <div class="row"><span>${s.day} · ${s.time} · ${s.attendees} adds</span><strong class="${tone(s.attention_ratio)}">${ratio(s.attention_ratio)}</strong></div>
      <div class="tags">${tags(s)}</div>
    </article>`).join("");
  $("side-list").scrollTop = 0;
}

function toggle(name) {
  if (selected.has(name)) selected.delete(name);
  else selected.add(name);
  updateResults();
}

function topicButton(t, className) {
  const b = document.createElement("button");
  b.className = className;
  b.dataset.topic = t.name;
  b.title = topicInfo(t);
  b.setAttribute("aria-label",b.title);
  b.setAttribute("aria-pressed",selected.has(t.name));
  b.onclick = () => {
    const top = b.getBoundingClientRect().top;
    toggle(t.name);
    // Keep the selected topic in place when the filter summary grows.
    window.scrollBy(0,b.getBoundingClientRect().top-top);
  };
  return b;
}

function renderRanking(numbered) {
  const list = $("ranking");
  const key = measure();
  const adjusted = key === "attention_ratio";
  const {min=0,max,base=0,ticks=[0,max/2,max]} = measures[key];
  const pos = n => 100*(n-min)/(max-min);
  list.classList.toggle("uniform",key==="none");
  if(key!=="none") list.style.setProperty("--base",pos(base)+"%");
  const scale = key === "none" ? "" : ticks.map(n =>
    `<span style="left:${pos(n)}%">${adjusted ? n+"×" : format(n)}</span>`).join("");
  list.innerHTML = `<div class="rank axis" aria-hidden="true"><span></span><span class="topic">Topic</span><span class="n">${key==="sessions" ? "" : "Sessions"}</span><span class="track">${scale}</span><strong>${adjusted ? "Ratio" : key==="sessions" ? "Count" : key==="none" ? "" : "Adds"}</strong></div>`;
  orderedTopics().forEach((t,i) => {
    const b = topicButton(t,"rank");
    const color = adjusted ? tone(t[key]) : "raw";
    const bar = key === "none" ? "" :
      `<i class="${color}" style="left:${pos(Math.min(base,t[key]))}%;width:${Math.abs(pos(t[key])-pos(base))}%"></i>`;
    b.innerHTML = `<span class="check"></span><span class="topic">${numbered ? (i+1)+". " : ""}${t.name}${t.sessions<5 ? "*" : ""}</span>
      <span class="n">${key==="sessions" ? "" : t.sessions+'<span class="mobile"> sessions</span>'}</span>
      <span class="track">${bar}</span><strong class="${color}">${value(t)}</strong>`;
    list.append(b);
  });
}

function renderOverview() {
  const map = view === "map";
  $("view-title").textContent = map ? "Explore related topics" : "Compare topics";
  $("map-panel").hidden = !map;
  $("picked").textContent = "";
  $("sizeBy").querySelector('[value="none"]').disabled = !map;
  if (!map && measure()==="none") $("sizeBy").value = "attention_ratio";
  $("measureHelp").textContent = measures[measure()].help+" ";
  if (measure()==="attention_ratio") {
    const link = document.createElement("button");
    link.className = "link";
    link.textContent = "How it works";
    link.onclick = () => show("about");
    $("measureHelp").append(link);
  }
  if (map) renderMap();
  else {
    $("ranking").hidden = $("small").hidden = false;
    renderRanking(false);
  }
}

function show(next) {
  if (next === "about" && view !== "about") previous = view;
  view = next;
  document.querySelectorAll("nav button").forEach(b => b.setAttribute("aria-pressed",b.dataset.view===view));
  $("workspace").hidden = view === "about";
  $("about").hidden = view !== "about";
  $("overview").hidden = view === "table";
  $("table").hidden = $("table-tools").hidden = view !== "table";
  if (view === "rank" || view === "map") renderOverview();
  if (view !== "about") updateResults();
  document.querySelector(`nav [data-view="${view}"]`).focus({preventScroll:true});
  if (matchMedia("(max-width: 960px)").matches) document.querySelector("nav").scrollIntoView();
  else window.scrollTo(0,0);
}

function renderTable(rows) {
  $("table-meta").textContent = rows.length+" of "+count(sessions.length);
  $("empty").hidden = rows.length > 0;
  $("sessionsTable").hidden = !rows.length;
  $("order").value = sortKey;
  $("direction").textContent = descending ? "↓ Desc" : "↑ Asc";
  document.querySelectorAll("th").forEach(th => {
    const current = th.dataset.sort===sortKey;
    th.setAttribute("aria-sort", current ? (descending ? "descending":"ascending") : "none");
    th.firstChild.textContent = columns[th.dataset.sort]+(current ? (descending ? " ↓":" ↑"):"");
  });
  document.querySelector("tbody").innerHTML = sortedRows(rows).map(s =>
    `<tr><td>${s.day}</td><td>${s.time}</td><td>${escapeText(s.title)}</td><td class="tags">${tags(s)}</td>
    <td data-label="Agenda adds">${s.attendees}</td><td data-label="Adjusted interest"><strong class="${tone(s.attention_ratio)}">${ratio(s.attention_ratio)}</strong></td></tr>`).join("");
}

function sortBy(key) {
  descending = key===sortKey ? !descending : ["attendees","attention_ratio"].includes(key);
  sortKey = key;
  renderTable(matching());
}
function downloadCSV() {
  const data = sortedRows(matching()).map(s => [s.day,s.time,s.title,s.tags.join("; "),s.attendees,s.attention_ratio.toFixed(3)]);
  data.unshift(["Day","Time","Session Title","Tags","Agenda adds","Time-adjusted interest ratio"]);
  const csv = data.map(row => row.map(v => '"'+String(v).replaceAll('"','""')+'"').join(",")).join("\r\n");
  const a = document.createElement("a");
  a.download = "siop2026_sessions_filtered.csv";
  a.href = URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"}));
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href),1000);
}


// Keep MDS coordinates on the full map. On narrow screens, separate numbered targets.
function renderMap(forceCompact=false) {
  const panel = $("map");
  panel.hidden = false;
  const width = panel.clientWidth;
  mapWidth = width;
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
  const compact = forceCompact || width < rem*39;
  const height = compact ? Math.max(460,width*1.12) : Math.max(730,rem*(width < rem*48 ? 56 : 48));
  const pad = compact ? 25 : 36;
  const key = measure();
  const ordered = orderedTopics();
  const max = ordered[0][key];
  $("mapHelp").textContent = "Nearby dots suggest similar topic names. " +
    (key==="none" ? "" : "Dot area shows the selected measure. ") +
    (compact ? "Numbers match the list below. Some markers shift slightly to avoid overlap." : "Select a dot or label to filter.");
  $("map-legend").hidden = key !== "attention_ratio";
  if (key==="attention_ratio") $("mapHelp").textContent += " Green is above baseline and rust is below.";
  $("ranking").hidden = $("small").hidden = !compact;
  if (compact) renderRanking(true);
  panel.style.height = height+"px";
  panel.innerHTML = '<svg aria-hidden="true"></svg>';
  const svg = panel.firstChild;
  const note = $("map-note");
  $("picked").textContent = "";
  note.textContent = "Select a topic to see its session count, agenda adds and adjusted interest.";
  function line(x,y,x2,y2) {
    const l = document.createElementNS("http://www.w3.org/2000/svg","line");
    for (const [k,v] of Object.entries({x1:x,y1:y,x2,y2})) l.setAttribute(k,v);
    svg.append(l);
  }
  const points = ordered.map((t,i) => {
    const size = key==="none" ? 16 : (compact ? 20 : 32)*Math.sqrt(t[key]/max);
    const x = pad + t.x*(width-2*pad), y = pad + (1-t.y)*(height-2*pad);
    const mark = topicButton(t,(compact ? "number " : "dot ")+(key==="attention_ratio" ? tone(t[key]) : ""));
    const d = 32;
    mark.style.width = d+"px";
    mark.style.height = compact ? "38px" : d+"px";
    mark.innerHTML = `<span style="width:${size}px;height:${size}px"></span>`+(compact ? `<b>${i+1}</b>` : "");
    panel.append(mark);
    const label = compact ? mark : topicButton(t,"name");
    if (!compact) {
      mark.tabIndex = -1;
      mark.onmousedown = e => e.preventDefault();
      mark.style.left = x-d/2+"px";
      mark.style.top = y-d/2+"px";
      label.textContent = t.name;
      panel.append(label);
    }
    const display = () => {
      note.textContent = (compact ? (i+1)+". " : "")+topicInfo(t);
      $("picked").textContent = compact ? (i+1)+". "+t.name : "";
    };
    for (const button of new Set([label,mark])) {
      button.onfocus = button.onpointerenter = display;
      button.addEventListener("click",display);
    }
    return {x,y,label,d,priority:t.attention_ratio};
  });
  // Keep the label layout stable as the measure changes.
  points.sort((a,b) => b.priority-a.priority);
  const leaders = [];
  const boxes = compact ? [] : points.map(({x,y,d}) => ({x:x-d/2,y:y-d/2,w:d,h:d}));
  const fits = (x,y,w,h) => x>=4 && x+w<=width-4 && y>=4 && y+h<=height-4 &&
    boxes.every(b => x+w+4<=b.x || b.x+b.w+4<=x || y+h+4<=b.y || b.y+b.h+4<=y);
  // Try positions around each dot, preferring short leaders and centered labels.
  for (const {x,y,label,d} of points) {
    const w=label.offsetWidth, h=label.offsetHeight;
    let left,top;
    for (let r=0; r<(compact ? Math.max(width,height) : 120) && left===undefined; r+=3) {
      const gap = d/2+5+r;
      const candidates = [];
      if (!compact) {
        for (const shift of [0,.16,-.16,.32,-.32,.45,-.45]) {
          candidates.push([shift*w,-gap-h/2],[shift*w,gap+h/2],[-gap-w/2,shift*h],[gap+w/2,shift*h]);
        }
      }
      for (let i=0;i<24;i++) {
        const a=i*Math.PI/12;
        candidates.push([Math.cos(a)*r,Math.sin(a)*r]);
      }
      for (const [dx,dy] of candidates) {
        const l=Math.round(Math.max(5,Math.min(width-w-5,x+dx-w/2)));
        const t=Math.round(Math.max(5,Math.min(height-h-5,y+dy-h/2)));
        if (!fits(l,t,w,h)) continue;
        // Keep leader lines out of other labels and markers.
        if (!compact) {
          const endX=Math.max(l,Math.min(l+w,x)), endY=Math.max(t,Math.min(t+h,y));
          const path={x:Math.min(x,endX), y:Math.min(y,endY), w:Math.abs(x-endX), h:Math.abs(y-endY)};
          const overlaps = (a,b) => a.x < b.x+b.w && b.x < a.x+a.w && a.y < b.y+b.h && b.y < a.y+a.h;
          if (leaders.some(a=>overlaps(a,{x:l,y:t,w,h}))) continue;
          if (boxes.some(a=>(a.x!==x-d/2 || a.y!==y-d/2) && overlaps(a,path))) continue;
          leaders.push(path);
        }
        left=l; top=t; break;
      }
    }
    if (left===undefined) {
      if (!compact) return renderMap(true);
      // A very narrow embed may have no space left. The full ranked key is still usable.
      panel.hidden = true;
      $("map-legend").hidden = true;
      $("mapHelp").textContent = "Widen the window to see the map. All topics are listed below.";
      return;
    }
    boxes.push({x:left,y:top,w,h});
    label.style.left = left+"px";
    label.style.top = top+"px";
    if (!compact) {
      line(x,y,Math.max(left,Math.min(left+w,x)),Math.max(top,Math.min(top+h,y)));
    }
  }
}

for (const [key,label] of Object.entries(columns)) {
  const th = document.createElement("th");
  th.dataset.sort = key;
  const button = document.createElement("button");
  button.onclick = () => sortBy(key);
  th.append(button);
  document.querySelector("thead tr").append(th);
  $("order").add(new Option(label,key));
}
for (const name of topics.map(t=>t.name).sort()) {
  const label = document.createElement("label");
  const input = document.createElement("input");
  input.type = "checkbox";
  input.value = name;
  input.onchange = () => toggle(name);
  label.append(input,name);
  $("choices").append(label);
}
document.querySelectorAll("nav button").forEach(b=>b.onclick=()=>show(b.dataset.view));
$("openTable").onclick = () => show("table");
$("back").onclick = () => show(previous);
document.querySelector(".method").onclick = () => show("about");
$("sizeBy").onchange = renderOverview;
$("searchBox").oninput = updateResults;
$("preview-order").onchange = () => {
  sortKey = $("preview-order").value;
  descending = true;
  updateResults();
};
$("pick").onclick = () => $("picker").showModal();
$("done").onclick = () => $("picker").close();
$("clearTopics").onclick = () => {selected.clear(); updateResults()};
$("clearSel").onclick = () => {
  selected.clear();
  $("searchBox").value = "";
  updateResults();
  (view==="table" ? $("searchBox") : $("sizeBy")).focus();
};
$("order").onchange = e => sortBy(e.target.value);
$("direction").onclick = () => sortBy(sortKey);
$("download").onclick = downloadCSV;

new ResizeObserver(() => {
  const width = $("map").clientWidth;
  if (view === "map" && width && width!==mapWidth) renderMap();
  mapWidth = width;
}).observe($("map"));
renderOverview();
updateResults();
