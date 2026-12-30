// Activity builders turn a short teacher setup into ordinary editable slides.
// They reuse the editor's existing drag rules, page links and save/export paths.
let pictureGameDraft, gameImageTarget, gameImages = [];
const gameSizes = ["Standard", "Large", "Extra large"];
const gameSpacings = ["Close", "Standard", "Wide"];
const gameFeedback = ["Visual and sound", "Visual only", "Sound only", "Off"];
const gameVisual = d => d.feedback < 2;
const gameSound = d => d.feedback === 0 || d.feedback === 2;
const gameTitle = kind => kind === "match" ? "Picture Match" : "Picture Quiz";
const gamePalette = {
  ink: "#2b2450", bg: "#f7f4ff", lilac: "#e7dfff", white: "#ffffff",
  wine: "#4825a0", green: "#d5f4e4", greenInk: "#14523a", honey: "#fff0cb",
};
const gameImageKeys = () => [...new Set([
  ...uploadKeys().reverse(), ...Object.keys(artwork), ...clipKeys, ...Object.keys(collectionArt),
])];
const gameStarterImages = () => ["Red apple", "Green apple", "Gold star", "Basket"]
  .filter(key => src(key));
function startPictureGame(kind) {
  const [apple, green, star, basket] = gameStarterImages();
  pictureGameDraft = kind === "match" ? {
    kind, title: "Find the match!",
    pairs: [[apple, apple], [green, green], [star, star]],
  } : {
    kind, title: "Picture Quiz",
    questions: [
      { prompt: "Tap the star.", image: "", choices: [apple, star, basket], correct: 1 },
      { prompt: "Tap the green apple.", image: "", choices: [green, basket, apple], correct: 0 },
    ],
  };
  Object.assign(pictureGameDraft, {size:0, spacing:1, feedback:0, customize:false, previewQuestion:0, previewCorrect:false});
  gameImageTarget = null;
  renderPictureGame();
  dialog.showModal();
  $("#gameTitle").focus();
}
function gameImageButton(key, code, words) {
  return `<button type="button" class="gameImageButton" data-act="gamePick:${code}" aria-label="${esc(words + (key ? ": " + labelFor(key) : ": Choose picture"))}">${key ? img(src(key), "") : "<b>＋</b>"}<span>${esc(key ? labelFor(key) : "Choose picture")}</span></button>`;
}
function renderPictureGame() {
  const d = pictureGameDraft;
  let rows;
  if (d.kind === "match") {
    rows = d.pairs.map(([from, to], i) =>
      `<fieldset class="gameSet"><legend>Pair ${i + 1}</legend><div class="gamePair">
      <div><small>Drag this</small>${gameImageButton(from, i + "-0", "Pair " + (i + 1) + " draggable")}</div>
      <div><small>Match it to this</small>${gameImageButton(to, i + "-1", "Pair " + (i + 1) + " target")}</div>
      </div><div class="gameRowActions">${btn("gameSame:" + i, "Copy", "Use same picture", "outline", "", !from)}
      ${btn("gameRemove:" + i, "Trash2", "Remove pair " + (i + 1), "outline", "", d.pairs.length <= 2)}</div></fieldset>`,
    ).join("");
  } else {
    rows = d.questions.map((question, i) =>
      `<fieldset class="gameSet"><legend>Question ${i + 1}</legend>
      <label>Prompt <input data-game-prompt="${i}" maxlength="85" value="${esc(question.prompt)}" placeholder="e.g. Tap the red apple"></label>
      <div class="gamePromptPic"><div><small>Optional clue picture</small>${gameImageButton(question.image, i + "-prompt", "Question " + (i + 1) + " clue picture")}</div>
      ${question.image ? btn("gameClear:" + i, "X", "Remove clue", "outline") : ""}</div>
      <p>Choose the pictures, then mark one as correct.</p>
      <div class="gameChoices">${question.choices.map((key, j) =>
        `<div class="gameChoice">${gameImageButton(key, i + "-" + j, "Question " + (i + 1) + " answer " + (j + 1))}
        <label><input type="radio" name="gameCorrect${i}" data-game-correct="${i}" value="${j}" ${question.correct === j ? "checked" : ""}> Correct<span class="gameVisuallyHidden"> answer ${j + 1}</span></label>
        ${btn("gameRemoveChoice:" + i + "-" + j, "X", "Remove", "outline", "Remove answer " + (j + 1), question.choices.length <= 2)}</div>`,
      ).join("")}</div>
      <div class="gameRowActions">${btn("gameAddChoice:" + i, "Plus", "Add answer", "outline", "", question.choices.length >= 4)}
      ${btn("gameRemove:" + i, "Trash2", "Remove question " + (i + 1), "outline", "", d.questions.length <= 1)}</div></fieldset>`,
    ).join("");
  }
  const intro = d.kind === "match"
    ? "Pick 2 to 5 pairs. Use the same picture twice or pair two different pictures. The drop targets are set up for you."
    : "Use 1 to 8 questions with 2 to 4 picture answers each. A correct answer unlocks the next question.";
  dialog.innerHTML =
    `<div class="stack pictureGame"><div class="spread"><h2>${gameTitle(d.kind)}</h2>${btn("dismiss", "X", "", "", "Close activity setup")}</div>
    <p>${intro} You can change the examples below. Upload your own pictures in Uploads first, then pick them here.</p>
    <label>Activity name <input id="gameTitle" maxlength="60" value="${esc(d.title)}"></label>
    <details class="gameCustomize" ${d.customize ? "open" : ""}>
      <summary>Customize activity</summary>
      <div class="gameCustomizeControls">
        ${gameOptions("Picture size", "size", gameSizes, d.size)}
        ${gameOptions(d.kind === "match" ? "Space between rows" : "Space between answers", "spacing", gameSpacings, d.spacing)}
        ${gameOptions("Answer feedback", "feedback", gameFeedback, d.feedback)}
      </div>
      <p class="gameCustomizationHint">${d.kind === "match" ? "Pieces still snap into place and count toward the total." : "A correct answer still unlocks Next question. Visual feedback includes the try-again hint."}</p>
      <div class="gamePreviewControls">
        <strong>Live preview</strong>
        ${d.kind === "quiz" ? gameOptions("Preview question", "previewQuestion", d.questions.map((_,i) => "Question " + (i+1)), d.previewQuestion) : ""}
        <label><input type="checkbox" id="gamePreviewCorrect" ${d.previewCorrect ? "checked" : ""}> ${d.kind === "match" ? "Show completed match" : "Show correct answer"}</label>
      </div>
      <div id="gameLayoutPreview" aria-hidden="true"></div>
      <small>Preview only. Your lesson changes when you choose Add to lesson.</small>
    </details>
    ${rows}<div>${btn("gameAdd", "Plus", d.kind === "match" ? "Add pair" : "Add question", "outline", "",
        d.kind === "match" ? d.pairs.length >= 5 : d.questions.length >= 8)}</div>
    <p id="gameStatus" role="alert"></p>
    <div class="gameRowActions">${btn("gameBuild", "Plus", "Add to lesson", "primary")} ${btn("dismiss", null, "Cancel")}</div></div>`;
  $("#gameTitle").oninput = e => {
    d.title = e.target.value;
    renderGameLayoutPreview();
  };
  const customize = dialog.querySelector(".gameCustomize");
  customize.ontoggle = () => {
    // Ignore a deferred toggle from a details element replaced by the picker.
    if (!customize.isConnected) return;
    d.customize = customize.open;
    renderGameLayoutPreview();
  };
  customize.querySelectorAll("[data-game-option]").forEach(el => {
    el.onchange = () => {
      d[el.dataset.gameOption] = +el.value;
      renderGameLayoutPreview();
    };
  });
  $("#gamePreviewCorrect").onchange = e => {
    d.previewCorrect = e.target.checked;
    renderGameLayoutPreview();
  };
  renderGameLayoutPreview();
  dialog.querySelectorAll("[data-game-prompt]").forEach(el => {
    el.oninput = () => {
      d.questions[+el.dataset.gamePrompt].prompt = el.value;
      renderGameLayoutPreview();
    };
  });
  dialog.querySelectorAll("[data-game-correct]").forEach(el => {
    el.onchange = () => {
      d.questions[+el.dataset.gameCorrect].correct = +el.value;
      renderGameLayoutPreview();
    };
  });
}
function gameOptions(label, field, choices, selected) {
  return `<label>${label}<select data-game-option="${field}">${choices.map((value,i) =>
    `<option value="${i}" ${i === selected ? "selected" : ""}>${esc(value)}</option>`).join("")}</select></label>`;
}
function renderGameLayoutPreview() {
  const stage = $("#gameLayoutPreview"), d = pictureGameDraft;
  if (!stage || !stage.closest("details").open) return;
  const title = d.title.trim() || gameTitle(d.kind);
  const i = d.previewQuestion;
  const p = d.kind === "match" ? makeMatchPage(d,title)
    : makeQuizPage(d,title,d.questions.map((_,j) => "preview-" + j),i);
  if (d.previewCorrect && d.kind === "match") {
    const counter = p.items.find(o => o.widget === "counter");
    counter.count = counter.goal;
    const reward = p.items.find(o => o.id === counter.reward);
    if (reward) reward.hidden = false;
    for (const o of p.items.filter(o => o.drag)) {
      const target = p.items.find(t => t.id === o.target);
      o.x = target.x + (target.w-o.w)/2;
      o.y = target.y + (target.h-o.h)/2;
    }
  } else if (d.previewCorrect) {
    const correct = p.items.find(o => o.actions);
    const reply = [{type:correct.click,to:correct.to}, ...correct.actions];
    for (const a of reply) {
      const item = p.items.find(o => o.id === a.to);
      if (item) item.hidden = a.type === "Hide";
    }
  }
  fitGamePage(p, W(page()), H(page()));
  stage.style.aspectRatio = p.width + " / " + p.height;
  stage.style.maxWidth = (300 * p.width / p.height) + "px";
  stage.style.backgroundColor = p.color;
  stage.innerHTML = p.items.filter(o => !o.hidden && o.zone !== "drop").map(o => {
    const url = o.asset ? src(o.asset) : "";
    const style = `left:${100*o.x/p.width}%;top:${100*o.y/p.height}%;width:${100*o.w/p.width}%;height:${100*o.h/p.height}%;` +
      `opacity:${o.opacity ?? 1};color:${o.shape ? "inherit" : o.color || gamePalette.ink};` +
      `background:${o.labelFill ? o.labelColor : o.shape ? o.color : "transparent"};` +
      `font-size:${100*(o.size || 20)/p.width}cqw;justify-content:${o.align === "left" ? "start" : "center"};`;
    const contents = o.widget === "counter" ? `${o.count || 0} / ${o.goal}`
      : o.text != null ? esc(o.text) : url ? img(url) : !o.shape ? "?" : "";
    return `<span class="gamePreviewPiece" style="${style}">${contents}</span>`;
  }).join("");
}
function gamePicGrid() {
  const q = $("#gameImageSearch").value.trim().toLowerCase();
  gameImages = gameImageKeys().filter(k => labelFor(k).toLowerCase().includes(q)).slice(0, 60);
  $("#gameImageResults").innerHTML = gameImages.length ? gameImages.map((key, i) =>
    `<button type="button" class="tile" data-act="gameUse:${i}">${img(src(key), "")}<span>${esc(labelFor(key))}</span></button>`,
  ).join("") : "<p>No pictures match that search.</p>";
}
function gamePick(value) {
  gameImageTarget = value;
  dialog.innerHTML =
    '<div class="stack pictureGame"><div class="spread"><h2>Choose picture</h2>' +
    btn("gameBack", "X", "", "", "Back to activity setup") +
    '</div><label>Search pictures and uploads<input type="search" id="gameImageSearch"></label><div class="grid gameImageResults" id="gameImageResults"></div></div>';
  $("#gameImageSearch").oninput = gamePicGrid;
  gamePicGrid();
  dialog.scrollTop = 0;
  $("#gameImageSearch").focus();
}
function restoreGameSetup() {
  const code = gameImageTarget;
  gameImageTarget = null;
  renderPictureGame();
  dialog.querySelector(`[data-act="gamePick:${code}"]`)?.focus();
}
function gameRowsAction(action, index) {
  renderPictureGame();
  const row = dialog.querySelectorAll(".gameSet")[index];
  (row?.querySelector(`[data-act^="${action}"]`) || row?.querySelector(".gameImageButton") ||
   dialog.querySelector('[data-act="gameAdd"]'))?.focus();
}
function pictureGameCommand(k, v) {
  if (k === "preset" && ["pictureMatch", "pictureQuiz"].includes(v)) {
    startPictureGame(v === "pictureMatch" ? "match" : "quiz");
    return true;
  }
  if (!dialog.open || !pictureGameDraft || !/^game[A-Z]/.test(k)) return false;
  const d = pictureGameDraft, [row, col] = (v || "").split("-");
  const i = Number(row), j = Number(col);
  switch (k) {
    case "gamePick": gamePick(v); break;
    case "gameBack": restoreGameSetup(); break;
    case "gameUse": {
      const key = gameImages[i];
      if (!key || !gameImageTarget || !src(key)) break;
      const [a,b] = gameImageTarget.split("-");
      if (d.kind === "match") d.pairs[+a][+b] = key;
      else if (b === "prompt") d.questions[+a].image = key;
      else d.questions[+a].choices[+b] = key;
      restoreGameSetup();
      break;
    }
    case "gameAdd": {
      if (d.kind === "match" && d.pairs.length < 5) d.pairs.push(["", ""]);
      else if (d.kind === "quiz" && d.questions.length < 8)
        d.questions.push({ prompt: "Tap the correct picture.", image: "", choices: ["", ""], correct: 0 });
      gameRowsAction("gamePick", (d.pairs || d.questions).length - 1);
      break;
    }
    case "gameRemove": {
      const list = d.pairs || d.questions;
      if (list.length > (d.kind === "match" ? 2 : 1)) {
        list.splice(i, 1);
        if (d.previewQuestion > i) d.previewQuestion--;
        d.previewQuestion = Math.min(d.previewQuestion,list.length-1);
      }
      gameRowsAction("gameRemove", Math.min(i, list.length - 1));
      break;
    }
    case "gameSame":
      d.pairs[i][1] = d.pairs[i][0]; gameRowsAction("gamePick", i); break;
    case "gameClear":
      d.questions[i].image = ""; gameRowsAction("gamePick", i); break;
    case "gameAddChoice":
      if (d.questions[i].choices.length < 4) d.questions[i].choices.push("");
      renderPictureGame();
      dialog.querySelector(`[data-act="gamePick:${i}-${d.questions[i].choices.length - 1}"]`)?.focus();
      break;
    case "gameRemoveChoice": {
      const q = d.questions[i];
      if (q.choices.length > 2) {
        q.choices.splice(j, 1);
        if (q.correct === j) q.correct = 0;
        else if (q.correct > j) q.correct--;
      }
      gameRowsAction("gamePick", i);
      break;
    }
    case "gameBuild": addPictureGame(d); break;
    default: return false;
  }
  return true;
}
function addPictureGame(d) {
  const report = text => $("#gameStatus").textContent = text;
  const valid = key => typeof key === "string" && key && src(key);
  const title = d.title.trim() || gameTitle(d.kind);
  if (d.kind === "match") {
    if (d.pairs.some(pair => pair.some(k => !valid(k)))) return report("Choose both pictures for every pair.");
    for (const col of [0,1]) if (new Set(d.pairs.map(pair => pair[col])).size !== d.pairs.length)
      return report("Use a different picture in each row of a column so every match is clear.");
  } else {
    for (const [i,q] of d.questions.entries()) {
      if (q.choices.some(k => !valid(k))) return report("Choose every answer picture for question " + (i + 1) + ".");
      if (new Set(q.choices).size !== q.choices.length)
        return report("Use different answer pictures within question " + (i + 1) + ".");
    }
  }
  const current = page(), width = W(current), height = H(current);
  const pages = d.kind === "match" ? [makeMatchPage(d, title)] : makeQuizPages(d,title);
  // Match the current lesson's page dimensions, including portrait projects.
  for (const p of pages) fitGamePage(p,width,height);
  const replaceEmpty = project.pages.length === 1 && !current.items.length &&
    !current.bg && (!current.color || current.color === "#ffffff") && !current.pageName && !current.linkId;
  dialog.close();
  pictureGameDraft = null;
  commit(() => {
    idx = replaceEmpty ? 0 : project.pages.length;
    if (replaceEmpty) project.pages.splice(0, 1, ...pages);
    else project.pages.push(...pages);
    selectMany([]);
    left = "Activities";
    right = "";
  });
  toast(gameTitle(d.kind) + " added · try it in Preview.");
}
function fitGamePage(p,width,height) {
  const scale = Math.min(width / 960, height / 540);
  p.width = width; p.height = height;
  for (const o of p.items) {
    o.x = (width - 960*scale)/2 + o.x*scale;
    o.y = (height - 540*scale)/2 + o.y*scale;
    o.w *= scale; o.h *= scale;
    if (o.size) o.size *= scale;
    if (o.radius) o.radius *= scale;
  }
}
function gameText(text, x, y, w, h, size, extra = {}) {
  return piece(text, x, y, w, h, { asset: "", text, size, color: gamePalette.ink, font: "Rounded", ...extra });
}
function gameTile(name,x,y,w,h,color) {
  return piece(name,x,y,w,h,{ asset: "", shape: "Rounded", color });
}
function gamePicture(key,x,y,w,h,extra={}) {
  return piece(labelFor(key),x,y,w,h,{ asset:key,alt:labelFor(key),...extra });
}
function gamePage(name) {
  return {...blank(), color: gamePalette.bg, pageName:name};
}
function gameNotice(text,x,y,w,h,size,fill,color,extra={}) {
  return gameText(text,x,y,w,h,size,{labelFill:true,labelColor:fill,radius:18,color,...extra});
}
function makeMatchPage(d,title) {
  const p = gamePage("Picture Match · " + title);
  const count = d.pairs.length, row = Math.min(116, Math.floor(345/count));
  const top = 125 + Math.round((345 - row*count)/2);
  const gap = [2,5,16][d.spacing];
  const tray = row-gap;
  const size = Math.min(111, tray-[9,5,2][d.size]);
  const visual = gameVisual(d);
  const done = gameNotice("✓ All matched!", 332, 477, 295, 43, 28, gamePalette.green, gamePalette.greenInk, {hidden:true});
  const progress = piece("Matches", 820, 26, 82, 49, {
    asset:"",widget:"counter",goal:count,reward:visual ? done.id : "",alt:"Number matched",
  });
  p.items.push(
    gameText(title, 60, 14, 735, 56, title.length > 38 ? 32 : 43),
    gameText("Drag each picture to its match.", 220, 69, 520, 33, 23), progress, ...(visual ? [done] : []),
  );
  const targets = [];
  for (let n=0; n<count; n++) {
    // Rotate the targets so the answers are not lined up across the rows.
    const j = (n+1)%count, y = top+n*row, key=d.pairs[j][1];
    p.items.push(gameTile("Draggable tray", 104, y, 275, tray, gamePalette.white));
    p.items.push(gameTile("Match tray", 526, y, 328, tray, gamePalette.white));
    const pad = piece("Match " + labelFor(key), 538, y, 314, tray, {
      asset:"",zone:"drop",alt:"Drop on " + labelFor(key),
    });
    // The whole tray accepts a drop, centered onto its lavender slot.
    const padding = Math.min(6, tray-size);
    const slotX = pad.x + (pad.w-size-padding)/2;
    const slotY = y + (tray-size-padding)/2;
    p.items.push(gameTile("Place picture here", slotX, slotY, size+padding, size+padding, gamePalette.lilac));
    p.items.push(gamePicture(key, Math.min(543,slotX-size-4), y+(tray-size)/2, size,size,{alt:"Match for " + labelFor(key)}));
    targets[j] = pad;
    p.items.push(pad);
  }
  for (let i=0;i<count;i++) {
    const key=d.pairs[i][0], y=top+i*row;
    p.items.push(gamePicture(key, 242-size/2, y+(tray-size)/2, size,size, {
      drag:true,target:targets[i].id,snap:true,freeze:true,back:true,
      counter:progress.id,dropSound:gameSound(d) ? "cue-ping" : "",
    }));
  }
  return p;
}
function makeQuizPages(d,title) {
  const ids = d.questions.map(() => uid());
  return d.questions.map((_, i) => makeQuizPage(d,title,ids,i));
}
function makeQuizPage(d,title,ids,i) {
  const q=d.questions[i], visual=gameVisual(d);
  const prompt = q.prompt.trim() || (q.image ? "Find the matching picture." : "Tap the correct picture.");
  const p = {...gamePage(title + " · Question " + (i+1)),linkId:ids[i]};
  const ink=gamePalette.ink;
  const done=gameNotice(i+1 === ids.length ? "✓ You finished!" : "✓ You got it!", 225, 452, 290, 56, 29, gamePalette.green, gamePalette.greenInk, {hidden:true});
  const wrong=gameNotice("Try another picture", 225, 452, 290, 56, 24, gamePalette.honey, ink, {hidden:true});
  const next=i+1 < ids.length
    ? gameNotice("Next question ›", 530, 452, 260, 56, 26, gamePalette.wine, "#ffffff", {
        hidden:true,click:"Go to page",pageTarget:ids[i+1],alt:"Next question",
      }) : null;
  p.items.push(gameText("Question " + (i+1) + " of " + ids.length, 42, 17, 210, 35, 22, {align:"left"}));
  p.items.push(gameText(prompt, 62, 58, 836, 77, prompt.length > 45 ? 32 : 44));
  if (q.image) p.items.push(gamePicture(q.image, 419, 134, 122, 122, {alt:"Clue: " + labelFor(q.image)}));
  const n=q.choices.length, gap=[9,19,40][d.spacing];
  const w=Math.min([207,246,270][d.size], Math.floor((870-gap*(n-1))/n));
  const inset=[7,5,2][d.size];
  const x0=(960-(w*n+gap*(n-1)))/2;
  const h=q.image ? [173,181,187][d.size] : [248,269,286][d.size];
  const y=q.image ? 263 : (594-h)/2;
  const answers=[];
  for(let j=0;j<n;j++){
    const x=x0+j*(w+gap), key=q.choices[j];
    p.items.push(gameTile("Answer card " + (j+1),x,y,w,h,gamePalette.white));
    // Give every answer the same button and keyboard semantics, even with no visual hint.
    answers.push(gamePicture(key,x+inset,y+inset,w-2*inset,h-2*inset,{click:"Reveal",to:visual ? wrong.id : ""}));
  }
  const correct=answers[q.correct];
  const feedback=gameTile("Correct answer highlight", correct.x-inset,correct.y-inset,w,h,gamePalette.green);
  feedback.hidden=true;
  const settled=answers.map(a => gamePicture(a.asset,a.x,a.y,a.w,a.h,{
    hidden:true,opacity:!visual || a===correct ? 1 : 0.45,
  }));
  // In sound-only and quiet quizzes, reveal an identical, non-interactive
  // replacement so the correct answer stays keyboard- and tap-activatable.
  correct.click="Reveal";
  correct.to=visual ? done.id : settled[q.correct].id;
  correct.actions=[
    ...(visual ? [{type:"Hide",to:wrong.id},{type:"Reveal",to:feedback.id}] : []),
    ...settled.map(a=>({type:"Reveal",to:a.id})),
    ...(next ? [{type:"Reveal",to:next.id}] : []),
    ...answers.map(a=>({type:"Hide",to:a.id})),
  ];
  if(gameSound(d)) correct.clickSound="cue-ping";
  // Put the highlight above the blank card and its still picture above the highlight.
  p.items.push(...answers,...(visual ? [feedback] : []),...settled,...(visual ? [wrong,done] : []),...(next?[next]:[]));
  return p;
}
