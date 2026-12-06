/* Six conjugation sets used by the original Stitch cards. */
window.Conjugation = (() => {
  const irregular = {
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
    const stressed = /^(préfér|espér)$/.test(stem) ? stem.replace(/é([^é]*)$/, 'è$1') : stem;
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
    const auxiliary = reflexive || ['aller', 'venir', 'partir', 'sortir'].includes(infinitive) ? 'être' : 'avoir';
    const compound = irregular[auxiliary][0].split(' ').map((a, i) => a + ' ' + participle + (auxiliary === 'être' && i >= 3 ? 's' : ''));
    const all = [present, compound, imperfect, attach(future, ['ai', 'as', 'a', 'ons', 'ez', 'ont']), attach(future, imperfectEndings), subjunctive];
    return all.map((answers, tense) => answers.map((answer, i) => {
      const accepted = [answer];
      if (tense === 1 && auxiliary === 'être') {
        const aux = irregular[auxiliary][0].split(' ')[i];
        accepted.push(aux + ' ' + participle + (i >= 3 ? 'es' : 'e'));
        if (i === 4) accepted.push(aux + ' ' + participle, aux + ' ' + participle + 'e');
      }
      if (tense === 1 && infinitive === 'sortir') {
        accepted.push(irregular.avoir[0].split(' ')[i] + ' sorti');
      }
      if (tense === 0 && infinitive === 'pouvoir' && i === 0) accepted.push('puis');
      if ((tense === 3 || tense === 4) && /^(préférer|espérer)$/.test(infinitive)) {
        accepted.push(answer.replace(/é([^é]*)$/, 'è$1'));
      }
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

  function hint(word, group, tense) {
    const reflexive = word.startsWith('s’');
    const infinitive = reflexive ? word.slice(2) : word;
    const endings = list => list.map(ending => '-' + ending).join(', ') + '.';
    if (tense === 0) {
      if (group === 'I') return { rule: 'Уберите -er и добавьте окончания настоящего времени.', endings: endings(['e', 'es', 'e', 'ons', 'ez', 'ent']) };
      if (group === 'II') return { rule: 'Уберите -ir и добавьте окончания настоящего времени. Во множественном числе появляется -iss-.', endings: endings(['is', 'is', 'it', 'issons', 'issez', 'issent']) };
      return { rule: 'Глагол III группы может менять основу в зависимости от местоимения.', endings: 'У глаголов III группы нет единого набора окончаний.' };
    }
    if (tense === 1) {
      const auxiliary = reflexive || ['aller', 'venir', 'partir', 'sortir'].includes(infinitive) ? 'être' : 'avoir';
      const suffix = group === 'I' ? '-é' : group === 'II' ? '-i' : '';
      const rule = 'Спрягите вспомогательный глагол ' + auxiliary + ' в Présent и добавьте participe passé.';
      let detail = suffix ? 'Окончание причастия: ' + suffix + '.' : 'Окончание причастия зависит от глагола.';
      if (auxiliary === 'être') detail += ' Согласование с подлежащим: -e, -s или -es.';
      return { rule, endings: detail };
    }
    if (tense === 2) {
      const rule = infinitive === 'être'
        ? 'Используйте особую основу Imparfait и добавьте окончания.'
        : 'Возьмите основу формы nous в Présent без -ons и добавьте окончания.';
      return { rule, endings: endings(imperfectEndings) };
    }
    if (tense === 3 || tense === 4) {
      const rule = 'Возьмите основу будущего времени. Обычно это инфинитив; у глаголов на -re уберите финальную -e. У некоторых глаголов основа особая.';
      return { rule, endings: endings(tense === 3 ? ['ai', 'as', 'a', 'ons', 'ez', 'ont'] : imperfectEndings) };
    }
    if (irregular[infinitive]?.[3]) return { rule: 'После que используйте Subjonctif. У этого глагола особые основы или окончания.', endings: 'Общий набор окончаний для этого глагола не подходит.' };
    return { rule: 'После que обычно используйте основу формы ils в Présent без -ent. Для nous и vous возьмите основу формы nous без -ons.', endings: endings(['e', 'es', 'e', 'ions', 'iez', 'ent']) };
  }

  const normalize = value => value.normalize('NFC').toLocaleLowerCase('fr').trim()
    .replace(/[’‘]/g, "'").replace(/\s+/g, ' ').replace(/\s*'\s*/g, "'");
  const matches = form => (form.accepted || [form.answer]).some(answer => normalize(answer) === normalize(form.value));
  return { forms, hint, matches };
})();
