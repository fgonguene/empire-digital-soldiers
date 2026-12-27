/* Tableau d'Honneur des Soldats — Empire Digital Soldiers
   JavaScript sans dépendance. Données : data/soldats.js + data/modules/mXX.js (un fichier par module).
   Vues : #/ (tableau) et #/soldat/14 (fiche, adressable directement). */
(function () {
  'use strict';

  /* ------------------------------------------------------------ données et règles */
  var SOLDATS = (window.EDS_TDH_SOLDATS || []).slice();
  var MODULES = (window.EDS_TDH_MODULES || []).slice().sort(function (a, b) { return a.id - b.id; });
  var NB_MODULES = 12, CAPITAL = 90;
  var GRADES = [['Soldat', 90, 'soldat'], ['Caporal', 200, 'caporal'], ['Sergent', 300, 'sergent'], ['Adjudant', 400, 'adjudant'], ['Major', 500, 'major'],
    ['Lieutenant', 600, 'lieutenant'], ['Capitaine', 700, 'capitaine'], ['Commandant', 800, 'commandant'], ['Colonel', 900, 'colonel'], ['Général', 1000, 'general']];
  var COMPOSANTES = [['recherche', 'Cas de recherche', 20], ['pratique', 'Cas pratique', 30], ['terrain', 'Travail de terrain', 20],
    ['assiduite', 'Assiduité', 20], ['bonus', 'Bonus d’engagement', 10]];
  /* Badges officiels et points exceptionnels : data/distinctions.js (catalogue décidé par Franck, plus de règles automatiques). */
  var DIST = window.EDS_TDH_DISTINCTIONS || {catalogue: [], attributions: [], exceptionnels: []};
  var CAT = {}; DIST.catalogue.forEach(function (c) { CAT[c.id] = c; });
  var PIN_KEY = 'eds-tdh-pin';
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ------------------------------------------------------------ utilitaires */
  function $(id) { return document.getElementById(id); }
  function esc(t) { return String(t).replace(/[&<>"']/g, function (c) { return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]; }); }
  function fmt(v, dec) { if (v === null || v === undefined) return '—'; var r = Math.round(v * 10) / 10; var s = dec ? r.toFixed(dec) : String(r); return s.replace('.', ','); }
  function fmtK(v) { return String(v).replace(/\B(?=(\d{3})+(?!\d))/g, '\u202f'); }
  function norm(t) { return t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
  function initiales(nom) { var p = nom.split(/\s+/); return (p[0][0] + (p.length > 1 ? p[p.length - 1][0] : '')).toUpperCase(); }
  function nn(n) { return (n < 10 ? '0' : '') + n; }
  function gradeIdx(pts) { var i = 0; GRADES.forEach(function (g, k) { if (pts >= g[1]) i = k; }); return i; }
  function gimg(i) { return 'assets/grades/' + GRADES[i][2] + '.svg'; }
  function ordinal(r) { return r + (r === 1 ? 'er' : 'e'); }
  function pluriel(g, n) { return n > 1 ? (g === 'Caporal' ? 'Caporaux' : g === 'Général' ? 'Généraux' : g + 's') : g; }
  function r2(v) { return Math.round(v * 100) / 100; }
  function store(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }

  /* ------------------------------------------------------------ calcul du classement jusqu'au module « idx » */
  function totalModule(s) { var t = 0; COMPOSANTES.forEach(function (c) { if (s[c[0]] !== null && s[c[0]] !== undefined) t += s[c[0]]; }); return t; }
  function compute(idx) {
    var byN = {};
    SOLDATS.forEach(function (s) { byN[s.n] = {n: s.n, nom: s.nom, photo: !!s.photo, forts: s.pointsForts || '', cum: CAPITAL, mods: [], badges: [], mod: null, modTot: 0}; });
    MODULES.slice(0, idx + 1).forEach(function (m) {
      m.soldats.forEach(function (d) {
        var p = byN[d.n]; if (!p) return;
        var tot = totalModule(d);
        p.cum += tot; p.mods[m.id] = {data: d, tot: tot};
      });
    });
    var cur = MODULES[idx], list = Object.keys(byN).map(function (k) { return byN[k]; });
    // badges décernés jusqu'au module affiché, et points exceptionnels (affichés en toute transparence sur la fiche)
    DIST.attributions.forEach(function (a) { var c = CAT[a.badge], p = byN[a.n]; if (c && p && c.module <= cur.id) p.badges.push(c); });
    list.forEach(function (p) { p.badges.sort(function (a, b) { return (a.type === 'commandement') - (b.type === 'commandement') || a.module - b.module; }); p.exc = []; });
    DIST.exceptionnels.forEach(function (e) { var p = byN[e.n]; if (p && e.module <= cur.id) { p.cum += e.points; p.exc.push(e); } });
    list.forEach(function (p) { p.cum = r2(p.cum); });
    list.forEach(function (p) { var r = p.mods[cur.id]; p.mod = r ? r.data : null; p.modTot = r ? r.tot : 0; p.gi = gradeIdx(p.cum);
    });
    // rang général : à égalité de points, le total du dernier module départage (règle officielle)
    list.forEach(function (p) { p.rank = 1 + list.filter(function (o) { return o.cum > p.cum || (o.cum === p.cum && o.modTot > p.modTot); }).length;
      p.modRank = 1 + list.filter(function (o) { return o.modTot > p.modTot; }).length; });
    list.sort(function (a, b) { return b.cum - a.cum || b.modTot - a.modTot || a.n - b.n; });
    return {list: list, byN: byN, mod: cur};
  }

  /* ------------------------------------------------------------ état */
  var state = {idx: MODULES.length - 1, q: '', sort: 'rang', pin: parseInt(store(PIN_KEY) || '0', 10) || 0, cmp: 0, detail: null};
  var C = null, PREV = null;
  function recompute() { C = compute(state.idx); PREV = state.idx > 0 ? compute(state.idx - 1) : null; }

  /* ------------------------------------------------------------ fragments */
  function avatar(p, cls) {
    var inner = p.photo
      ? '<img src="assets/soldats/' + nn(p.n) + '.webp" alt="" loading="lazy" decoding="async" width="52" height="52">'
      : '<span class="ini">' + esc(initiales(p.nom)) + '</span>';
    return '<span class="av ' + (cls || '') + (p.photo ? '' : ' medallion') + '">' + inner + '</span>';
  }
  function badgeIcons(arr) {
    if (!arr.length) return '';
    return '<span class="bdgs" title="' + arr.length + ' badge' + (arr.length > 1 ? 's' : '') + '">' + arr.map(function (b) {
      return '<img class="bdg' + (b.type === 'commandement' ? ' cmd' : '') + '" src="assets/badges/' + b.visuel + '.svg" alt="' + esc(b.nom) + '" title="' + esc(b.nom) + '" width="20" height="20">'; }).join('') +
      (arr.length > 1 ? '<span class="bdg-n">' + arr.length + '</span>' : '') + '</span>';
  }
  function gradeTag(gi) { return '<span class="grd g' + gi + '"><img src="' + gimg(gi) + '" alt="" width="26" height="26"><span>' + GRADES[gi][0] + '</span></span>'; }
  function counter(to, dec) { return '<span data-to="' + to + '" data-dec="' + (dec || 0) + '">' + fmt(to, dec) + '</span>'; }

  /* en-tête et pied de page : identiques sur le tableau et sur les fiches */
  function setChrome() {
    var m = C.mod, bouc = MODULES.slice(0, state.idx + 1).filter(function (x) { return x.boucle; }).map(function (x) { return nn(x.id); });
    $('rec-txt').textContent = 'Module ' + nn(m.id) + ' // ' + (m.boucle ? 'bouclé' : 'en cours');
    $('ftr-txt').textContent = (m.boucle ? 'Notes arrêtées' : 'Résultats provisoires') + ' — Module' + (bouc.length > 1 ? 's ' + bouc.join(' et ') : ' ' + nn(m.id)) + '. Classement général provisoire jusqu’à la fin de la formation. Mise à jour après chaque module, depuis le registre officiel d’évaluation.';
  }

  /* ------------------------------------------------------------ vue tableau */
  function renderList() {
    var m = C.mod, sur = m.totalSur || 100;
    setChrome();
    // modules
    var h = '';
    for (var i = 0; i < NB_MODULES; i++) {
      var pub = i < MODULES.length;
      h += '<button type="button" class="pill" data-mod="' + i + '"' + (pub ? '' : ' disabled') + ' aria-pressed="' + (i === state.idx) + '">' +
        (pub ? 'Module ' + nn(MODULES[i].id) + (i === state.idx ? (MODULES[i].boucle ? ' · bouclé' : ' · en cours') : '') : 'M' + nn(i + 1)) + '</button>';
    }
    $('mods').innerHTML = h;
    // provisoire : notes du module arrêtées, classement général provisoire jusqu'à la fin de la formation
    var bouc = MODULES.slice(0, state.idx + 1).filter(function (x) { return x.boucle; }).map(function (x) { return nn(x.id); });
    $('provis').hidden = false;
    if (m.boucle) {
      $('provis-kick').textContent = 'Classement général provisoire';
      $('provis-txt').textContent = (bouc.length > 1 ? 'Notes des Modules ' + bouc.slice(0, -1).join(', ') + ' et ' + bouc[bouc.length - 1] + ' arrêtées.' : 'Notes du Module ' + nn(m.id) + ' arrêtées.') + ' Le classement général reste provisoire : il bougera module après module, jusqu’à la fin de la formation.';
    } else {
      $('provis-kick').textContent = 'Résultats provisoires';
      $('provis-txt').textContent = 'Module ' + nn(m.id) + ' — ' + (m.statut || 'notes en cours de correction') + (sur < 100 ? '. Les totaux sont affichés sur ' + sur + ' en attendant les notes manquantes.' : '.');
    }
    // chiffres de guerre
    var L = C.list, best = L[0];
    var avgC = Math.round(L.reduce(function (a, p) { return a + p.cum; }, 0) / L.length * 10) / 10;
    var nb = L.reduce(function (a, p) { return a + p.badges.length; }, 0);
    var nGrad = L.filter(function (p) { return p.gi >= 1; }).length, topG = Math.max.apply(null, L.map(function (p) { return p.gi; }));
    var gAvg = GRADES[gradeIdx(avgC) + 1];
    var stats = [['Soldats en lice', counter(L.length), 'soldats', 'La cohorte pilote, au complet.'],
      [topG > 1 ? 'Gradés' : 'Caporaux', counter(nGrad), nGrad > 1 ? (topG > 1 ? 'gradés' : 'caporaux') : (topG > 1 ? 'gradé' : 'caporal'), nGrad ? 'Les premiers grades de la cohorte.' : 'Le premier galon se gagne à 200 pts.'],
      ['Meilleur total', counter(best.cum, best.cum % 1 ? 1 : 0), 'pts', esc(best.nom) + ' ouvre la marche.'],
      ['Moyenne générale', counter(avgC, avgC % 1 ? 1 : 0), 'pts', gAvg ? 'À ' + fmt(gAvg[1] - avgC) + ' pt' + (gAvg[1] - avgC >= 2 ? 's' : '') + ' du grade de ' + gAvg[0] + '.' : 'Points cumulés, capital de départ compris.'],
      ['Badges décernés', counter(nb), nb > 1 ? 'badges' : 'badge', 'Chaque exploit laisse une trace.']];
    $('stats').className = 'stats five';
    $('stats').innerHTML = stats.map(function (s) { return '<div class="card corners stat reveal"><p class="kick">' + s[0] + '</p><p class="v"><b>' + s[1] + '</b><small>' + s[2] + '</small></p><p>' + s[3] + '</p></div>'; }).join('');
    // podium (top 3 du module)
    $('pod-sub').textContent = 'Classement général · après le Module ' + nn(m.id);
    var top = L.slice(0, 3);
    $('podium').innerHTML = [1, 0, 2].map(function (i) {
      var p = top[i]; if (!p) return '<div></div>';
      var img = p.photo ? '<img src="assets/soldats/' + nn(p.n) + '-800.webp" alt="" width="400" height="400">' : '<span class="no" style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-family:var(--f-display);font-size:48px;color:var(--or)">' + esc(initiales(p.nom)) + '</span>';
      return '<a class="pod p' + (i + 1) + ' btn-reset reveal" href="#/soldat/' + p.n + '" aria-label="' + ordinal(i + 1) + ' du classement général : ' + esc(p.nom) + ', ' + GRADES[p.gi][0] + ', voir la fiche">' +
        '<span class="medal" aria-hidden="true">' + ['I', 'II', 'III'][i] + '</span><span class="ph">' + img + '<span class="gins g' + p.gi + '" aria-hidden="true"><img src="' + gimg(p.gi) + '" alt=""></span></span>' +
        '<span class="nm">' + esc(p.nom) + '</span><span class="pgr g' + p.gi + '">' + GRADES[p.gi][0] + '</span><span class="meta">N°' + nn(p.n) + (p.badges.length ? ' · ' + badgeIcons(p.badges) : '') + '</span>' +
        '<span class="pts">' + counter(p.cum, p.cum % 1 ? 1 : 0) + '<small>pts</small></span><span class="base" aria-hidden="true">' + (i + 1) + '</span></a>';
    }).join('');
    // voie des grades
    var counts = GRADES.map(function (g, i) { return L.filter(function (p) { return p.gi === i; }).length; });
    $('ladder').innerHTML = GRADES.map(function (g, i) {
      return '<li class="' + (counts[i] ? 'on' : '') + (i === 9 && !counts[i] ? ' top' : '') + '"><img src="' + gimg(i) + '" alt=""><b>' + g[0] + '</b><span>' + fmtK(g[1]) + ' PTS</span><em>' + (counts[i] ? counts[i] + ' ' + pluriel(g[0], counts[i]).toLowerCase() : (i > topG ? 'À conquérir' : '—')) + '</em></li>';
    }).join('');
    function pos(c) { var i = gradeIdx(c), lo = GRADES[i][1], hi = GRADES[i + 1] ? GRADES[i + 1][1] : lo + 100; return ((i + Math.min(1, (c - lo) / (hi - lo))) / 10 * 100 + 5); }
    var front = L[0], avgCum = L.reduce(function (a, p) { return a + p.cum; }, 0) / L.length;
    $('rail').innerHTML = '<div class="tr"><i data-w="' + pos(front.cum).toFixed(2) + '%"></i></div>' +
      '<div class="mk avg" style="left:' + pos(avgCum).toFixed(2) + '%"><i></i><span>Moyenne ' + fmt(avgCum) + '</span></div>' +
      '<div class="mk front" style="left:' + pos(front.cum).toFixed(2) + '%">' + avatar(front, 'round') + '<span>Front avancé · ' + esc(front.nom.split(' ')[0]) + ' ' + fmt(front.cum) + '</span></div>';
    var allSame = counts.filter(Boolean).length === 1;
    var nxt = GRADES[front.gi + 1];
    var repart = GRADES.map(function (g, i) { return [g[0], counts[i]]; }).filter(function (x) { return x[1]; }).reverse()
      .map(function (x) { return '<b>' + x[1] + ' ' + pluriel(x[0], x[1]) + '</b>'; });
    $('ladder-txt').innerHTML = (allSame ? 'Toute la cohorte porte le grade de <b>' + GRADES[front.gi][0] + '</b>. ' : 'La cohorte compte ' + repart.slice(0, -1).join(', ') + ' et ' + repart[repart.length - 1] + '. ') +
      (nxt ? (allSame ? 'Le plus proche du ' + nxt[0] + ' : <b class="g">' + esc(front.nom) + '</b>, à ' + fmt(nxt[1] - front.cum) + ' pts. Le prochain galon est à portée.'
        : 'Personne n’est encore ' + nxt[0] + ' : <b class="g">' + esc(front.nom) + '</b> ouvre la voie, à ' + fmt(nxt[1] - front.cum) + ' pts.') : '<b class="g">' + esc(front.nom) + '</b> a atteint le sommet.');
    // classement
    $('n-sold').textContent = L.length;
    $('cls-sub').textContent = 'Points cumulés · capital de départ ' + CAPITAL + ' pts';
    $('th-mod').textContent = 'Module ' + nn(m.id);
    $('sorts').innerHTML = [['rang', 'Par rang'], ['nom', 'Par nom'], ['num', 'Par N°']].map(function (o) {
      return '<button type="button" class="pill" data-sort="' + o[0] + '" aria-pressed="' + (state.sort === o[0]) + '">' + o[1] + '</button>'; }).join('');
    renderRows();
    observe(document.getElementById('v-list'));
  }

  function renderRows() {
    var m = C.mod, sur = m.totalSur || 100, q = norm(state.q.trim());
    var rows = C.list.filter(function (p) { return !q || norm(p.nom).indexOf(q) > -1; });
    if (state.sort === 'nom') rows = rows.slice().sort(function (a, b) { return norm(a.nom).localeCompare(norm(b.nom)); });
    if (state.sort === 'num') rows = rows.slice().sort(function (a, b) { return a.n - b.n; });
    var T = '', K = '';
    rows.forEach(function (p) {
      var cls = (p.rank <= 3 ? 'top top' + p.rank : '') + (p.n === state.pin ? ' me' : '') + ' gr' + p.gi;
      var mono = p.rank <= 3 ? '' : 'mono';
      var me = p.n === state.pin ? '<span class="me-tag">Toi</span>' : '';
      var href = '#/soldat/' + p.n;
      var modTxt = p.mod ? fmt(p.modTot) : '—';
      T += '<tr class="' + cls + '"><td><span class="rk-n">' + p.rank + '</span></td>' +
        '<th scope="row"><a class="who-btn" href="' + href + '">' + avatar(p, mono) + '<span><span class="nm">' + esc(p.nom) + '</span>' + me +
        '<span class="sub"><span class="num">N°' + nn(p.n) + '</span>' + badgeIcons(p.badges) + '</span></span></a></th>' +
        '<td>' + gradeTag(p.gi) + '</td>' +
        '<td class="r"><span class="big">' + modTxt + '</span><span class="unit"> /' + sur + '</span><span class="minibar"><i style="width:' + Math.round(p.modTot / sur * 100) + '%"></i></span></td>' +
        '<td class="r"><span class="big or">' + fmt(p.cum) + '</span><span class="unit"> pts</span></td>' +
        '<td class="r"><a class="go" href="' + href + '" aria-label="Ouvrir la fiche de ' + esc(p.nom) + '"><svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18"><path d="M9 5l7 7-7 7"/></svg></a></td></tr>';
      K += '<li class="' + cls + '"><a href="' + href + '" aria-label="' + esc(p.nom) + ', ' + ordinal(p.rank) + ', ' + fmt(p.cum) + ' points">' +
        '<span class="rk-n">' + p.rank + '</span>' + avatar(p, mono) + '<span class="who"><span class="nm">' + esc(p.nom) + me + '</span>' +
        '<span class="sub">' + gradeTag(p.gi) + '<span class="num">N°' + nn(p.n) + '</span>' + badgeIcons(p.badges) + '</span></span>' +
        '<span class="pts"><b>' + fmt(p.cum) + '</b><span class="unit">PTS</span></span></a></li>';
    });
    $('rows').innerHTML = T; $('cards').innerHTML = K;
    $('empty').hidden = rows.length > 0;
    $('empty').textContent = 'Aucun Soldat ne correspond à « ' + state.q + ' ».';
    $('count').textContent = rows.length === C.list.length ? C.list.length + ' Soldats classés · à égalité de points, le total du Module ' + nn(m.id) + ' départage' : rows.length + ' Soldat' + (rows.length > 1 ? 's' : '') + ' sur ' + C.list.length;
    var pin = C.byN[state.pin];
    $('pinned').innerHTML = pin && !q ? '<a class="pinned" href="#/soldat/' + pin.n + '" style="text-decoration:none"><span class="tag">Ton dossier</span>' + avatar(pin) +
      '<span class="who"><b>' + esc(pin.nom) + '</b><span class="mono-s" style="font-size:12px">' + ordinal(pin.rank) + ' · ' + fmt(pin.cum) + ' pts cumulés</span></span><span class="rk" aria-hidden="true">' + pin.rank + '</span></a>' : '';
  }

  /* ------------------------------------------------------------ vue fiche */
  function renderFiche(n) {
    var p = C.byN[n]; if (!p) { location.hash = '#/'; return; }
    var m = C.mod, sur = m.totalSur || 100;
    var det = state.detail !== null && state.detail <= state.idx ? MODULES[state.detail] : m;
    var dr = p.mods[det.id], d = dr ? dr.data : null, dsur = det.totalSur || 100;
    var nxt = GRADES[p.gi + 1], cur = GRADES[p.gi];
    var prog = nxt ? (p.cum - cur[1]) / (nxt[1] - cur[1]) * 100 : 100;
    var evo = 'Premier classement : la tendance s’affichera dès le Module ' + nn(m.id + 1) + '.';
    if (PREV) { var before = PREV.byN[n].rank, diff = before - p.rank;
      evo = diff > 0 ? '<span class="evo-up">▲ +' + diff + ' place' + (diff > 1 ? 's' : '') + '</span> depuis le Module ' + nn(MODULES[state.idx - 1].id) : diff < 0 ? '<span class="evo-down">▼ ' + diff + ' place' + (diff < -1 ? 's' : '') + '</span> depuis le Module ' + nn(MODULES[state.idx - 1].id) : '= Même rang qu’au Module ' + nn(MODULES[state.idx - 1].id); }
    var parts = p.nom.split(' ');
    var photo = p.photo
      ? '<img src="assets/soldats/' + nn(p.n) + '-800.webp" srcset="assets/soldats/' + nn(p.n) + '.webp 480w, assets/soldats/' + nn(p.n) + '-800.webp 800w" sizes="(max-width:480px) 92vw, 440px" alt="Portrait de ' + esc(p.nom) + '" width="440" height="440">'
      : '<span class="no"><b>' + esc(initiales(p.nom)) + '</b><span>Photo à venir</span></span>';
    // points forts
    var forts = p.forts;
    if (!forts) {
      // les deux meilleures composantes (en proportion du barème) sur l'ensemble des modules affichés
      var best = {}, plus = state.idx > 0;
      MODULES.slice(0, state.idx + 1).forEach(function (M) { var r = p.mods[M.id]; if (!r) return;
        [['recherche', 'le cas de recherche', 20], ['pratique', 'le cas pratique', 30], ['terrain', 'le travail de terrain', 20], ['assiduite', 'l’assiduité', 20], ['bonus', 'le bonus d’engagement', 10]].forEach(function (x) {
          var v = r.data[x[0]]; if (v === null || v === undefined) return; var q = v / x[2];
          if (!best[x[0]] || q > best[x[0]].q) best[x[0]] = {q: q, t: x[1] + ' (' + fmt(v) + '/' + x[2] + (plus ? ' · ' + M.code : '') + ')'}; }); });
      var top2 = Object.keys(best).map(function (k) { return best[k]; }).sort(function (a, b) { return b.q - a.q; }).slice(0, 2);
      forts = top2.length ? 'Ses armes maîtresses : ' + top2.map(function (x) { return x.t; }).join(' et ') + '.' : 'Le dossier se remplira dès la première note.';
    }
    // tuiles modules
    var tiles = '';
    for (var i = 0; i < NB_MODULES; i++) {
      var M = MODULES[i], r = M && i <= state.idx ? p.mods[M.id] : null;
      tiles += r ? '<li class="done"><button type="button" class="btn-reset" data-detail="' + i + '" aria-pressed="' + (M.id === det.id) + '" style="display:block;width:100%"><span>' + M.code + '</span><b>' + fmt(r.tot) + '</b><small>' + (M.boucle ? '/' + (M.totalSur || 100) : 'provisoire /' + (M.totalSur || 100)) + '</small></button></li>'
        : '<li><span>M' + nn(i + 1) + '</span><b>—</b><small>à venir</small></li>';
    }
    // composantes
    var comps = COMPOSANTES.map(function (c) {
      var v = d ? d[c[0]] : null;
      if (v === null || v === undefined) {
        var pend = c[0] === 'pratique' && !det.boucle;
        return '<li><div class="l"><span>' + c[1] + '</span><span class="v ' + (pend ? 'pend' : 'none') + '">' + (pend ? 'En cours de correction' : 'Non noté') + '</span></div><div class="gauge"><i class="' + (pend ? 'pend' : '') + '" data-w="0%"></i></div></li>';
      }
      return '<li><div class="l"><span>' + c[1] + '</span><span class="v">' + fmt(v) + ' / ' + c[2] + '</span></div><div class="gauge"><i data-w="' + Math.round(v / c[2] * 100) + '%"></i></div></li>';
    }).join('');
    var qz = d ? d.quiz : null;
    comps += '<li><div class="l"><span>Quiz <span class="tag-ht">Hors total</span></span><span class="v ht">' + (qz === null || qz === undefined ? 'Non noté' : fmt(qz) + ' / 20') + '</span></div><div class="gauge"><i class="ht" data-w="' + (qz ? Math.round(qz / 20 * 100) : 0) + '%"></i></div></li>';
    // badges
    var bd = p.badges.length ? '<ul class="decos">' + p.badges.map(function (b) {
      return '<li class="' + (b.type === 'commandement' ? 'cmd' : '') + '"><img src="assets/badges/' + b.visuel + '.svg" alt="" width="72" height="72"><span><small>' +
        (b.type === 'commandement' ? 'Badge de commandement' : 'Module ' + nn(b.module)) + '</small><b>' + esc(b.nom) + '</b><em>' + esc(b.motif) + '</em></span></li>'; }).join('') + '</ul>'
      : '<div class="card nodeco"><p>Pas encore de décoration. Le catalogue compte ' + DIST.catalogue.length + ' distinctions : la prochaine peut être la tienne.</p></div>';
    // capital : bonus transférés et réserves reportées d'un module à l'autre, points exceptionnels
    var caps = []; MODULES.slice(0, state.idx + 1).forEach(function (M) { var r = p.mods[M.id]; if (r && r.data.transfert > 0) caps.push([M, r.data.transfert, r.data.reserve]); });
    var last = caps.length ? caps[caps.length - 1] : null;
    var capital = '<div class="card capital"><span class="kick b">Capital reporté</span><b>' + (last ? '+' + fmt(last[1]) : '0') + '<small> pt' + (last && last[1] >= 2 ? 's' : '') + '</small></b><p>' +
      (last ? (last[2] ? 'Réserve reportée' : 'Bonus transféré') + ' vers le Module ' + nn(last[0].id + 1) + ' : un capital déjà gagné.' : 'Aucun report pour l’instant. Le bonus au-delà de 10/10 se reporte sur le module suivant.') + '</p>' +
      (caps.length > 1 ? '<ul class="caps">' + caps.map(function (c) { return '<li><span>Module ' + nn(c[0].id) + ' → ' + nn(c[0].id + 1) + (c[2] ? ' · réserve' : ' · bonus transféré') + '</span><b>+' + fmt(c[1]) + ' pt' + (c[1] >= 2 ? 's' : '') + '</b></li>'; }).join('') + '</ul>' : '') + '</div>' +
      p.exc.map(function (e) { return '<div class="card exc"><span class="kick">Points exceptionnels</span><p class="l">Points exceptionnels : <b>+' + fmt(e.points) + '</b> — ' + esc(e.libelle) + '</p><p class="m">Décision de Franck du 23/12/2026, comptée dans le total général.</p></div>'; }).join('');
    // comparaison
    if (!state.cmp || state.cmp === n) state.cmp = C.list[0].n === n ? C.list[1].n : C.list[0].n;
    var o = C.byN[state.cmp];
    var opts = C.list.filter(function (x) { return x.n !== n; }).map(function (x) { return '<option value="' + x.n + '"' + (x.n === o.n ? ' selected' : '') + '>' + x.rank + '. ' + esc(x.nom) + '</option>'; }).join('');
    var od = o.mods[det.id] ? o.mods[det.id].data : null;
    function cr(label, a, b, max) {
      return '<li><div class="a"><b>' + fmt(a) + '</b><i data-w="' + Math.round((a || 0) / max * 100) + '%"></i></div><span>' + label + '</span><div class="bb"><i data-w="' + Math.round((b || 0) / max * 100) + '%"></i><b>' + fmt(b) + '</b></div></li>';
    }
    var g = function (x, k) { return x ? x[k] : null; };
    var cmpRows = cr('Recherche', g(d, 'recherche'), g(od, 'recherche'), 20) + cr('Pratique', g(d, 'pratique'), g(od, 'pratique'), 30) + cr('Terrain', g(d, 'terrain'), g(od, 'terrain'), 20) +
      cr('Assiduité', g(d, 'assiduite'), g(od, 'assiduite'), 20) + cr('Bonus', g(d, 'bonus'), g(od, 'bonus'), 10) + cr('Quiz', g(d, 'quiz'), g(od, 'quiz'), 20) +
      cr('Cumul', p.cum, o.cum, Math.max(p.cum, o.cum));
    var idx = C.list.indexOf(p), pv = C.list[(idx - 1 + C.list.length) % C.list.length], nx = C.list[(idx + 1) % C.list.length];
    var pinned = state.pin === n;

    $('v-fiche').innerHTML = '<section class="fiche"><div class="wrap">' +
      '<a class="back kick" href="#/"><svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18"><path d="M15 5l-7 7 7 7"/></svg>Retour au Tableau d’Honneur</a>' +
      '<div class="f-hero"><div class="f-photo"><div class="fr">' + photo + '<span class="numb">N°' + nn(p.n) + '</span></div><i class="cn tl"></i><i class="cn tr"></i><i class="cn bl"></i><i class="cn br"></i>' +
      '<span class="stamp">' + (p.rank <= 3 ? 'Podium général' : p.badges.length ? 'Soldat décoré' : 'Dossier actif') + '</span></div>' +
      '<div class="f-info"><p class="kick" style="color:var(--gris)">Dossier N°' + nn(p.n) + ' // Soldat en formation // Cohorte pilote 2026</p>' +
      '<h1 class="f-name">' + esc(parts[0]) + ' <span class="g">' + esc(parts.slice(1).join(' ')) + '</span></h1>' +
      '<div class="f-kpis"><div class="card kpi grade"><img src="' + gimg(p.gi) + '" alt=""><span><span class="kick">Grade actuel</span><span class="v">' + cur[0] + '</span></span></div>' +
      '<div class="card kpi"><span class="kick">Points cumulés</span><span class="v or">' + counter(p.cum, p.cum % 1 ? 1 : 0) + '</span>' +
        (p.exc.length ? '<span class="note">dont ' + p.exc.map(function (e) { return '+' + fmt(e.points) + ' pts exceptionnels'; }).join(', ') + '</span>' : '<span class="note">Capital de départ de ' + CAPITAL + ' pts compris.</span>') + '</div>' +
      '<div class="card kpi"><span class="kick">Classement général</span><span class="v">' + ordinal(p.rank) + '<small> /' + C.list.length + '</small></span><span class="note">' + evo + '</span></div></div>' +
      (nxt ? '<div class="card prog"><div class="top"><span class="kick" style="color:var(--gris)">Prochain grade</span><span class="nx"><img src="' + gimg(p.gi + 1) + '" alt=""><b>' + nxt[0] + '</b><span class="mono-s" style="font-size:12px">' + fmtK(nxt[1]) + ' PTS</span></span></div>' +
        '<div class="bar" role="progressbar" aria-valuemin="' + cur[1] + '" aria-valuemax="' + nxt[1] + '" aria-valuenow="' + p.cum + '" aria-label="Progression vers ' + nxt[0] + '"><i data-w="' + Math.max(2, prog).toFixed(1) + '%"></i></div>' +
        '<div class="lab"><span>' + fmtK(cur[1]) + ' PTS</span><b>Plus que ' + fmt(nxt[1] - p.cum) + ' pts</b><span>' + fmtK(nxt[1]) + ' PTS</span></div></div>'
        : '<div class="card prog"><b class="g" style="font-family:var(--f-display);font-size:28px">Grade suprême atteint.</b></div>') +
      '<div class="f-actions"><button type="button" class="pill" id="pin" aria-pressed="' + pinned + '">' + (pinned ? '★ Ton dossier épinglé' : '☆ Épingler comme mon dossier') + '</button>' +
      '<button type="button" class="pill" id="share">Partager ce dossier</button></div></div></div>' +
      '<div class="f-sec card forts reveal"><p class="kick b">F.01 // Points forts</p><p>' + esc(forts) + '</p></div>' +
      '<div class="f-sec reveal"><p class="kick b">F.02 // Module par module</p><h2 class="h3">Les <span class="g">états de service</span></h2><ol class="mtiles">' + tiles + '</ol>' +
      '<div class="card mdetail"><div class="hd"><span>Module ' + nn(det.id) + ' · ' + esc(det.titre) + '</span><span class="mono-s">' + (det.boucle ? 'Total' : 'Total provisoire') + ' <b>' + (dr ? fmt(dr.tot) : '—') + '</b> /' + dsur + '</span></div>' +
      '<ul class="comps">' + comps + '</ul><p class="foot">Le quiz informe sans compter dans le total.' + (det.boucle ? '' : ' Les composantes en cours de correction s’ajouteront dès leur notation.') + '</p></div></div>' +
      '<div class="f-sec duo reveal"><div><p class="kick b">F.03 // Badges</p><h2 class="h3">Les <span class="g">décorations</span>' + (p.badges.length ? ' <span class="cnt">' + p.badges.length + '</span>' : '') + '</h2>' + bd + '</div>' +
      '<div><p class="kick b">F.04 // Capital</p><h2 class="h3">Le <span class="g">report</span></h2>' + capital + '</div></div>' +
      '<div class="f-sec reveal"><p class="kick b">F.05 // Face à face</p><h2 class="h3">Compare avec un <span class="g">frère d’armes</span></h2><div class="card cmp">' +
      '<label><span class="kick" style="color:var(--gris)">Comparer avec</span><select id="cmp">' + opts + '</select></label>' +
      '<div class="who2"><span class="g">' + esc(parts[0]) + '</span><span class="b">' + esc(o.nom.split(' ')[0]) + '</span></div><ul>' + cmpRows + '</ul></div></div>' +
      '<nav class="navs" aria-label="Autres dossiers"><a class="nav-s" href="#/soldat/' + pv.n + '"><svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18"><path d="M15 5l-7 7 7 7"/></svg><span><small>Rang précédent</small><b>' + pv.rank + '. ' + esc(pv.nom) + '</b></span></a>' +
      '<a class="nav-s nx" href="#/soldat/' + nx.n + '"><span><small>Rang suivant</small><b>' + nx.rank + '. ' + esc(nx.nom) + '</b></span><svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18"><path d="M9 5l7 7-7 7"/></svg></a></nav>' +
      '</div></section>';
    document.title = p.nom + ' — N°' + nn(p.n) + ' · Tableau d’Honneur des Soldats';
    observe($('v-fiche'));
    if (p.rank <= 3) celebrate(n);
  }

  /* ------------------------------------------------------------ animations */
  function animateIn(root) {
    root.querySelectorAll('[data-to]').forEach(function (el) {
      if (el.dataset.done) return; el.dataset.done = 1;
      var to = parseFloat(el.dataset.to), dec = parseInt(el.dataset.dec, 10) || 0;
      if (reduce) { el.textContent = fmt(to, dec); return; }
      var t0 = null, dur = 1300;
      requestAnimationFrame(function step(ts) { if (!t0) t0 = ts; var k = Math.min(1, (ts - t0) / dur), e = 1 - Math.pow(1 - k, 3);
        el.textContent = dec ? fmt(Math.round(to * e * 10) / 10, dec) : String(Math.round(to * e)); if (k < 1) requestAnimationFrame(step); });
    });
    root.querySelectorAll('[data-w]').forEach(function (el) { requestAnimationFrame(function () { el.style.width = el.dataset.w; }); });
  }
  var io = 'IntersectionObserver' in window ? new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); animateIn(e.target); io.unobserve(e.target); } });
  }, {rootMargin: '0px 0px -8% 0px'}) : null;
  function observe(root) {
    var targets = root.querySelectorAll('.reveal, .sec, .f-hero, .ladder-card');
    if (!io || reduce) { targets.forEach(function (t) { t.classList.add('in'); }); animateIn(root); return; }
    targets.forEach(function (t) { io.observe(t); });
  }
  function celebrate(n) {
    if (reduce || store('eds-tdh-fete-' + n)) return; store('eds-tdh-fete-' + n, '1');
    var cv = document.createElement('canvas'); cv.className = 'confetti'; cv.setAttribute('aria-hidden', 'true'); document.body.appendChild(cv);
    var dpr = Math.min(2, window.devicePixelRatio || 1), W = cv.width = innerWidth * dpr, H = cv.height = innerHeight * dpr, ctx = cv.getContext('2d');
    var cols = ['#D4AF37', '#F2D36B', '#B8922A', '#0FB2F2', '#F5F5F5'], P = [];
    for (var i = 0; i < 140; i++) P.push({x: W / 2, y: H * .35, vx: (Math.random() - .5) * 16 * dpr, vy: (-Math.random() * 14 - 4) * dpr, s: (4 + Math.random() * 6) * dpr, r: Math.random() * 6, vr: (Math.random() - .5) * .3, c: cols[i % cols.length]});
    var t0 = performance.now();
    (function f(t) { var k = (t - t0) / 2200; ctx.clearRect(0, 0, W, H);
      P.forEach(function (p) { p.vy += .45 * dpr; p.vx *= .99; p.x += p.vx; p.y += p.vy; p.r += p.vr; ctx.save(); ctx.globalAlpha = Math.max(0, 1 - k); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillStyle = p.c; ctx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); ctx.restore(); });
      if (k < 1) requestAnimationFrame(f); else cv.remove(); })(t0);
  }

  /* ------------------------------------------------------------ routeur et événements */
  function route() {
    var mm = location.hash.match(/^#\/soldat\/(\d+)/);
    setChrome();
    $('v-list').hidden = !!mm; $('v-fiche').hidden = !mm;
    if (mm) { renderFiche(parseInt(mm[1], 10)); window.scrollTo(0, 0); $('contenu').focus({preventScroll: true}); }
    else { document.title = 'Le Tableau d’Honneur des Soldats — Empire Digital Soldiers'; state.detail = null; renderList(); if (route.last) window.scrollTo(0, 0); }
    route.last = !!mm;
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-mod]'); if (b && !b.disabled) { state.idx = parseInt(b.dataset.mod, 10); recompute(); renderList(); return; }
    var s = e.target.closest('[data-sort]'); if (s) { state.sort = s.dataset.sort; document.querySelectorAll('[data-sort]').forEach(function (x) { x.setAttribute('aria-pressed', x === s); }); renderRows(); return; }
    var dt = e.target.closest('[data-detail]'); if (dt) { state.detail = parseInt(dt.dataset.detail, 10); route(); return; }
    if (e.target.closest('#pin')) { var n = parseInt(location.hash.split('/')[2], 10); state.pin = state.pin === n ? 0 : n; store(PIN_KEY, String(state.pin)); route(); return; }
    if (e.target.closest('#share')) { var url = location.href, t = document.title;
      if (navigator.share) navigator.share({title: t, url: url}).catch(function () {});
      else if (navigator.clipboard) navigator.clipboard.writeText(url).then(function () { e.target.textContent = 'Lien copié'; }); }
  });
  document.addEventListener('change', function (e) { if (e.target.id === 'cmp') { state.cmp = parseInt(e.target.value, 10); var y = window.scrollY; route(); window.scrollTo(0, y); } });
  $('q').addEventListener('input', function (e) { state.q = e.target.value; renderRows(); });
  window.addEventListener('hashchange', route);

  if (!MODULES.length || !SOLDATS.length) { $('v-list').innerHTML = '<p class="wrap" style="padding:80px 0">Données indisponibles.</p>'; return; }
  recompute(); route();
})();
