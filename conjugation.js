/* Six conjugation sets used by the original Stitch cards. */
window.Conjugation = (() => {
  const irregular = {
    "boire": ["bois bois boit buvons buvez boivent","boir","bu"],
    "comprendre": ["comprends comprends comprend comprenons comprenez comprennent","comprendr","compris"],
    "apprendre": ["apprends apprends apprend apprenons apprenez apprennent","apprendr","appris"],
    "attendre": ["attends attends attend attendons attendez attendent","attendr","attendu"],
    "répondre": ["réponds réponds répond répondons répondez répondent","répondr","répondu"],
    "vendre": ["vends vends vend vendons vendez vendent","vendr","vendu"],
    "perdre": ["perds perds perd perdons perdez perdent","perdr","perdu"],
    "rendre": ["rends rends rend rendons rendez rendent","rendr","rendu"],
    "dormir": ["dors dors dort dormons dormez dorment","dormir","dormi"],
    "descendre": ["descends descends descend descendons descendez descendent","descendr","descendu"],
    "courir": ["cours cours court courons courez courent","courr","couru"],
    "tenir": ["tiens tiens tient tenons tenez tiennent","tiendr","tenu"],
    "obtenir": ["obtiens obtiens obtient obtenons obtenez obtiennent","obtiendr","obtenu"],
    "découvrir": ["découvre découvres découvre découvrons découvrez découvrent","découvrir","découvert"],
    "offrir": ["offre offres offre offrons offrez offrent","offrir","offert"],
    "souffrir": ["souffre souffres souffre souffrons souffrez souffrent","souffrir","souffert"],
    "servir": ["sers sers sert servons servez servent","servir","servi"],
    "sentir": ["sens sens sent sentons sentez sentent","sentir","senti"],
    "permettre": ["permets permets permet permettons permettez permettent","permettr","permis"],
    "promettre": ["promets promets promet promettons promettez promettent","promettr","promis"],
    "décrire": ["décris décris décrit décrivons décrivez décrivent","décrir","décrit"],
    "reconnaître": ["reconnais reconnais reconnaît reconnaissons reconnaissez reconnaissent","reconnaîtr","reconnu"],
    "remettre": ["remets remets remet remettons remettez remettent","remettr","remis"],
    "admettre": ["admets admets admet admettons admettez admettent","admettr","admis"],
    "maintenir": ["maintiens maintiens maintient maintenons maintenez maintiennent","maintiendr","maintenu"],
    "soutenir": ["soutiens soutiens soutient soutenons soutenez soutiennent","soutiendr","soutenu"],
    "intervenir": ["interviens interviens intervient intervenons intervenez interviennent","interviendr","intervenu"],
    "prévenir": ["préviens préviens prévient prévenons prévenez préviennent","préviendr","prévenu"],
    "dépendre": ["dépends dépends dépend dépendons dépendez dépendent","dépendr","dépendu"],
    "défendre": ["défends défends défend défendons défendez défendent","défendr","défendu"],
    "circonscrire": ["circonscris circonscris circonscrit circonscrivons circonscrivez circonscrivent","circonscrir","circonscrit"],
    "induire": ["induis induis induit induisons induisez induisent","induir","induit"],
    "déduire": ["déduis déduis déduit déduisons déduisez déduisent","déduir","déduit"],
    "acheter": ["achète achètes achète achetons achetez achètent","achèter","acheté"],
    "appeler": ["appelle appelles appelle appelons appelez appellent","appeller","appelé"],
    "jeter": ["jette jettes jette jetons jetez jettent","jetter","jeté"],
    "essayer": ["essaie essaies essaie essayons essayez essaient","essaier","essayé"],
    "payer": ["paie paies paie payons payez paient","paier","payé"],
    "protéger": ["protège protèges protège protégeons protégez protègent","protéger","protégé"],
    être: ['suis es est sommes êtes sont', 'ser', 'été', 'sois sois soit soyons soyez soient'],
    avoir: ['ai as a avons avez ont', 'aur', 'eu', 'aie aies ait ayons ayez aient'],
    aller: ['vais vas va allons allez vont', 'ir', 'allé', 'aille ailles aille allions alliez aillent'],
    faire: ['fais fais fait faisons faites font', 'fer', 'fait', 'fasse fasses fasse fassions fassiez fassent'],
    pouvoir: ['peux peux peut pouvons pouvez peuvent', 'pourr', 'pu', 'puisse puisses puisse puissions puissiez puissent'],
    vouloir: ['veux veux veut voulons voulez veulent', 'voudr', 'voulu', 'veuille veuilles veuille voulions vouliez veuillent'],
    venir: ['viens viens vient venons venez viennent', 'viendr', 'venu'],
    prendre: ['prends prends prend prenons prenez prennent', 'prendr', 'pris'],
    envoyer: ['envoie envoies envoie envoyons envoyez envoient', 'enverr', 'envoyé'],
    savoir: ['sais sais sait savons savez savent', 'saur', 'su', 'sache saches sache sachions sachiez sachent'],
    voir: ['vois vois voit voyons voyez voient', 'verr', 'vu'],
    devoir: ['dois dois doit devons devez doivent', 'devr', 'dû'],
    mettre: ['mets mets met mettons mettez mettent', 'mettr', 'mis'],
    partir: ['pars pars part partons partez partent', 'partir', 'parti'],
    sortir: ['sors sors sort sortons sortez sortent', 'sortir', 'sorti'],
    lire: ['lis lis lit lisons lisez lisent', 'lir', 'lu'],
    écrire: ['écris écris écrit écrivons écrivez écrivent', 'écrir', 'écrit'],
    conduire: ['conduis conduis conduit conduisons conduisez conduisent', 'conduir', 'conduit'],
    connaître: ['connais connais connaît connaissons connaissez connaissent', 'connaîtr', 'connu'],
    croire: ['crois crois croit croyons croyez croient', 'croir', 'cru'],
    dire: ['dis dis dit disons dites disent', 'dir', 'dit'],
    suivre: ['suis suis suit suivons suivez suivent', 'suivr', 'suivi'],
    vivre: ['vis vis vit vivons vivez vivent', 'vivr', 'vécu'],
    ouvrir: ['ouvre ouvres ouvre ouvrons ouvrez ouvrent', 'ouvrir', 'ouvert'],
    recevoir: ['reçois reçois reçoit recevons recevez reçoivent', 'recevr', 'reçu'],
    prétendre: ['prétends prétends prétend prétendons prétendez prétendent', 'prétendr', 'prétendu'],
    convaincre: ['convaincs convaincs convainc convainquons convainquez convainquent', 'convaincr', 'convaincu'],
    craindre: ['crains crains craint craignons craignez craignent', 'craindr', 'craint'],
    peindre: ['peins peins peint peignons peignez peignent', 'peindr', 'peint'],
    rejoindre: ['rejoins rejoins rejoint rejoignons rejoignez rejoignent', 'rejoindr', 'rejoint'],
    paraître: ['parais parais paraît paraissons paraissez paraissent', 'paraîtr', 'paru'],
    valoir: ['vaux vaux vaut valons valez valent', 'vaudr', 'valu', 'vaille vailles vaille valions valiez vaillent'],
    plaire: ['plais plais plaît plaisons plaisez plaisent', 'plair', 'plu'],
    rompre: ['romps romps rompt rompons rompez rompent', 'rompr', 'rompu'],
    acquérir: ['acquiers acquiers acquiert acquérons acquérez acquièrent', 'acquerr', 'acquis'],
    résoudre: ['résous résous résout résolvons résolvez résolvent', 'résoudr', 'résolu'],
    absoudre: ['absous absous absout absolvons absolvez absolvent', 'absoudr', 'absous'],
    conclure: ['conclus conclus conclut concluons concluez concluent', 'conclur', 'conclu'],
    mouvoir: ['meus meus meut mouvons mouvez meuvent', 'mouvr', 'mû'],
    pourvoir: ['pourvois pourvois pourvoit pourvoyons pourvoyez pourvoient', 'pourvoir', 'pourvu'],
    suffire: ['suffis suffis suffit suffisons suffisez suffisent', 'suffir', 'suffi'],
    vaincre: ['vaincs vaincs vainc vainquons vainquez vainquent', 'vaincr', 'vaincu'],
    coudre: ['couds couds coud cousons cousez cousent', 'coudr', 'cousu'],
    moudre: ['mouds mouds moud moulons moulez moulent', 'moudr', 'moulu'],
  };
  const pronouns = ['je', 'tu', 'il / elle', 'nous', 'vous', 'ils / elles'];
  const subjPronouns = ['que je', 'que tu', 'qu’il / elle', 'que nous', 'que vous', 'qu’ils / elles'];
  const imperfectEndings = ['ais', 'ais', 'ait', 'ions', 'iez', 'aient'];
  const attach = (stem, endings) => endings.map(ending => stem + ending);

  function regular(word, group) {
    const stem = word.slice(0, -2);
    const second = group === 'II';
    if (second) return [attach(stem, ['is', 'is', 'it', 'issons', 'issez', 'issent']), word, stem + 'i'];
    const stressed = /^(préfér|espér|allégu)$/.test(stem) ? stem.replace(/é([^é]*)$/, 'è$1') : stem;
    const nous = stem.endsWith('g') ? stem + 'e' : stem.replace(/c$/, 'ç');
    return [[stressed + 'e', stressed + 'es', stressed + 'e', nous + 'ons', stem + 'ez', stressed + 'ent'], word, stem + 'é'];
  }

  function forms(word, group) {
    const reflexive = word.startsWith('s’');
    const infinitive = reflexive ? word.slice(2) : word;
    const data = irregular[infinitive];
    const [present, future, participle, subj] = data
      ? [data[0].split(' '), data[1], data[2], data[3]?.split(' ')]
      : regular(infinitive, group);
    const stem = infinitive === 'être' ? 'ét' : present[3].slice(0, -3);
    const stemBeforeI = /(?:ger|cer)$/.test(infinitive)
      ? stem.replace(/ge$/, 'g').replace(/ç$/, 'c')
      : stem;
    const imperfect = imperfectEndings.map(ending => (ending.startsWith('i') ? stemBeforeI : stem) + ending);
    const singular = present[5].slice(0, -3);
    const subjunctive = subj || [singular + 'e', singular + 'es', singular + 'e', stemBeforeI + 'ions', stemBeforeI + 'iez', singular + 'ent'];
    const auxiliary = reflexive || ['aller','venir','partir','sortir','arriver','rester','entrer','retourner','passer','monter','descendre','tomber','intervenir'].includes(infinitive) ? 'être' : 'avoir';
    const compound = irregular[auxiliary][0].split(' ').map((a, i) => a + ' ' + participle + (auxiliary === 'être' && i >= 3 ? 's' : ''));
    const all = [present, compound, imperfect, attach(future, ['ai', 'as', 'a', 'ons', 'ez', 'ont']), attach(future, imperfectEndings), subjunctive];
    return all.map((answers, tense) => answers.map((answer, i) => {
      const accepted = [answer];
      if (tense === 1 && auxiliary === 'être') {
        const aux = irregular[auxiliary][0].split(' ')[i];
        accepted.push(aux + ' ' + participle + (i >= 3 ? 'es' : 'e'));
        if (i === 4) accepted.push(aux + ' ' + participle, aux + ' ' + participle + 'e');
      }
      if (tense === 1 && ['sortir','retourner','passer','monter','descendre'].includes(infinitive)) {
        accepted.push(irregular.avoir[0].split(' ')[i] + ' ' + participle);
      }
      if (tense === 0 && infinitive === 'pouvoir' && i === 0) accepted.push('puis');
      if ((tense === 3 || tense === 4) && /^(préférer|espérer)$/.test(infinitive)) {
        accepted.push(answer.replace(/é([^é]*)$/, 'è$1'));
      }
      if (['essayer','payer'].includes(infinitive)) {
        if (tense===0||tense===5) accepted.push(answer.replace(/ai(?=e)/,'ay'));
        if (tense===3||tense===4) accepted.push(answer.replace(/aier/,'ayer'));
      }
      if ((tense===3||tense===4)&&infinitive==='protéger') accepted.push(answer.replace('téger','tèger'));
      const prefix = candidate => {
        if (!reflexive) return candidate;
        const reflex = ['me', 'te', 'se', 'nous', 'vous', 'se'][i];
        return /^(me|te|se)$/.test(reflex) && /^[aeiouyéèê]/.test(candidate)
          ? reflex[0] + '’' + candidate
          : reflex + ' ' + candidate;
      };
      return { pronoun: (tense === 5 ? subjPronouns : pronouns)[i], answer: prefix(answer), accepted: accepted.map(prefix), value: '' };
    }));
  }

  // Endings are morphological suffixes, not complete answers. Null suffix means
  // a wholly irregular form; the prompt deliberately withholds the answer.
  const presentSpecial = {
    être:['s','s','t','mes','tes','nt'],
    avoir:['i','s','∅','ons','ez','nt'],
    aller:['ais','as','a','ons','ez','ont'],
    faire:['s','s','t','ons','tes','nt'],
    pouvoir:['x','x','t','ons','ez','ent'],
    vouloir:['x','x','t','ons','ez','ent'],
    valoir:['x','x','t','ons','ez','ent'],
    savoir:['s','s','t','ons','ez','ent'],
    dire:['s','s','t','ons','tes','ent'],
    vaincre:['s','s','∅','ons','ez','ent'],
    convaincre:['s','s','∅','ons','ez','ent'],
    prendre:['s','s','∅','ons','ez','ent'],
    apprendre:['s','s','∅','ons','ez','ent'],
    comprendre:['s','s','∅','ons','ez','ent'],
    mettre:['s','s','∅','ons','ez','ent'],
    permettre:['s','s','∅','ons','ez','ent'],
    promettre:['s','s','∅','ons','ez','ent'],
    remettre:['s','s','∅','ons','ez','ent'],
    admettre:['s','s','∅','ons','ez','ent'],
    coudre:['s','s','∅','ons','ez','ent'],
    moudre:['s','s','∅','ons','ez','ent'],
    rompre:['s','s','t','ons','ez','ent'],
    ouvrir:['e','es','e','ons','ez','ent'],
    découvrir:['e','es','e','ons','ez','ent'],
    offrir:['e','es','e','ons','ez','ent'],
    souffrir:['e','es','e','ons','ez','ent']
  };
  const presentNotes={
    être:'Формы полностью нерегулярны; вспоминайте их по лицам.',
    avoir:'Три разные основы; особые формы je, il и ils.',
    aller:'Нерегулярная основа v- для je, tu, il/elle и ils/elles; all- для nous и vous. Подсказки показывают часть формы после этих основ.',
    faire:'Особые формы vous и ils.',
    dire:'Особая форма vous.',
    pouvoir:'В единственном числе окончания -x, -x, -t.',
    vouloir:'В единственном числе окончания -x, -x, -t.',
    valoir:'В единственном числе окончания -x, -x, -t.',
    ouvrir:'III группа, но окончания как у -er.',
    découvrir:'III группа, но окончания как у -er.',
    offrir:'III группа, но окончания как у -er.',
    souffrir:'III группа, но окончания как у -er.',
    prendre:'Смена основы: prend- / pren- / prenn-.',
    apprendre:'Модель prendre: -prend- / -pren- / -prenn-.',
    comprendre:'Модель prendre: -prend- / -pren- / -prenn-.',
    acheter:'e → è в ударной основе.',
    appeler:'Удвоение l в ударной основе.',
    jeter:'Удвоение t в ударной основе.',
    payer:'Допустимы i и y в ударной основе.',
    essayer:'Допустимы i и y в ударной основе.',
    envoyer:'y → i в ударной основе.',
    préférer:'é → è в ударной основе.',
    espérer:'é → è в ударной основе.',
    protéger:'é → è; перед -ons сохраняется e после g.',
    alléguer:'é → è в ударной основе.'
  };
  const e1=['e','es','e','ons','ez','ent'];
  const e2=['is','is','it','issons','issez','issent'];
  const sub=['e','es','e','ions','iez','ent'];
  const fut=['ai','as','a','ons','ez','ont'];
  const imperfect=['ais','ais','ait','ions','iez','aient'];
  const dual=['sortir','retourner','passer','monter','descendre'];
  function hint(word, group, tense) {
    const reflexive=/^(s’|se )/.test(word);
    const infinitive=word.replace(/^(s’|se )/,'');
    const data=irregular[infinitive];
    const base=data?data[0].split(' '):regular(infinitive,group)[0];
    const future=data?data[1]:infinitive;
    const participle=data?data[2]:regular(infinitive,group)[2];
    const r=(rule, chips, label='ОКОНЧАНИЯ')=>({rule, chips, label, endings:chips.join(' · ')});
    const prefix=reflexive?'Возвратное местоимение + ': '';
    const spelling=/(ger)$/.test(infinitive)?'Перед -ons сохраняйте e после g.':/cer$/.test(infinitive)?'Перед -ons: c → ç.':'';
    if(tense===0){
      let endings=presentSpecial[infinitive]||(group==='I'?e1:group==='II'?e2:['s','s',base[2].endsWith('t')?'t':base[2].endsWith('d')?'∅':'t','ons','ez','ent']);
      const note=presentNotes[infinitive]||(group==='I'?spelling||'Основа инфинитива без -er.':group==='II'?'Во множественном числе -iss-.':'Сравните основы единственного и множественного числа.');
      return r(prefix+note,endings.map(x=>x==='∅'?x:'-'+x));
    }
    if(tense===1){
      const aux=reflexive||['aller','venir','partir','sortir','arriver','rester','entrer','retourner','passer','monter','descendre','tomber','intervenir'].includes(infinitive)?'être':'avoir';
      const choices=dual.includes(infinitive)?'être / avoir':aux;
      const suffix=group==='I'?'é':group==='II'?'i':(participle.match(/(?:u|is|it|ert|s|t|é|i)$/)||[''])[0];
      return r(prefix+choices+' au présent + participe passé'+(aux==='être'?' · согласование рода и числа':''),[choices,suffix?'-'+suffix:'participe'],'ФОРМУЛА');
    }
    if(tense===2)return r(prefix+(infinitive==='être'?'Особая основа ét-.':'Основа nous в Présent без -ons.'+(/ger$|cer$/.test(infinitive)?' Перед -ions / -iez обычное g / c.':'')),imperfect.map(x=>'-'+x));
    if(tense===3||tense===4){
      const regularStem=infinitive.endsWith('re')?infinitive.slice(0,-1):infinitive;
      return r(prefix+(future!==regularStem?'Особая основа '+future+'-.':infinitive.endsWith('re')?'Инфинитив без конечного -e.':'Основа инфинитива.'),(tense===3?fut:imperfect).map(x=>'-'+x));
    }
    const specialSub={être:['s','s','t','ons','ez','ent'],avoir:['e','es','t','ons','ez','ent']};
    const notes={être:'Особые основы soi- / soy-.',avoir:'Особые основы ai- / ay-.',aller:'Основы aill- / all-.',faire:'Особая основа fass-.',pouvoir:'Особая основа puiss-.',vouloir:'Основы veuill- / voul-.',savoir:'Особая основа sach-.',valoir:'Основы vaill- / val-.'};
    return r(prefix+(notes[infinitive]||'Основа ils без -ent; для nous / vous — основа nous без -ons.'), (specialSub[infinitive]||sub).map(x=>'-'+x));
  }

  const normalize = value => value.normalize('NFC').toLocaleLowerCase('fr').trim()
    .replace(/[’‘]/g, "'").replace(/\s+/g, ' ').replace(/\s*'\s*/g, "'");
  const matches = form => (form.accepted || [form.answer]).some(answer => normalize(answer) === normalize(form.value));
  return { forms, hint, matches };
})();
