// Testi IT / EN
export const STR = {
  it: {
    title: 'THE PASSENGERS', sub: '승객들 · I passeggeri',
    play: 'NUOVA PARTITA', cont: 'CONTINUA', notebook: 'TACCUINO', endings: 'FINALI', options: 'OPZIONI', credits: 'CREDITI', lang: 'LINGUA: ITALIANO',
    night: 'TURNO DI NOTTE', nightOn: 'Turno di notte: ATTIVO', nightOff: 'Turno di notte: spento',
    warnTitle: 'ATTENZIONE',
    warn: 'Questo gioco contiene violenza grafica, sangue e immagini disturbanti.\nSi consiglia di giocare con le cuffie, al buio.',
    accept: 'HO CAPITO',
    rulesTitle: '안내 · AVVISO AI PASSEGGERI',
    rules: ['Osserva chi incontri.', 'Se il passante non è una persona, fermalo prima che ti raggiunga.', 'Se il passante è una persona, lascialo passare.', 'Se qualcos\'altro è cambiato, torna indietro.', 'Esci dall\'Uscita 8.'],
    rulesFoot: 'Hai un solo colpo per ogni giro.',
    go: 'ENTRA',
    hintWalk: 'TIENI PREMUTA LA METÀ SINISTRA per camminare', hintLook: 'TRASCINA per guardarti intorno', rotate: 'Ruota il telefono in orizzontale', hintTurn: '↶ per tornare indietro', hintShoot: 'TIENI PREMUTA LA PISTOLA, rilascia per sparare',
    exit: 'Uscita', guiltLabel: 'Innocenti uccisi', stopped: 'Anomalie fermate', loopsT: 'Giri percorsi', timeT: 'Tempo',
    died: 'SEI MORTO', killedBy: 'Ti ha preso:', innocent: 'ERA UNA PERSONA.', wrong: 'Qualcosa non andava.', wrongMissed: 'Non te ne sei accorto:', wrongNone: 'Non c\'era niente di strano. Non dovevi tornare indietro.',
    tapCont: 'tocca per continuare', back: 'INDIETRO', reset: 'Cancella tutti i progressi', resetQ: 'Tocca di nuovo per confermare',
    sens: 'Sensibilità', vol: 'Volume', quality: 'Grafica', qLow: 'Leggera', qHigh: 'Normale',
    nbTitle: 'TACCUINO', nbPass: 'Passanti', nbAnom: 'Anomalie', unknown: '???',
    endTitle: 'FINALI', menu: 'MENU', pause: 'PAUSA', resume: 'RIPRENDI', quit: 'ESCI AL MENU',
    balance: 'BILANCIO', madeBy: 'Creato da AgonyApp',
    credits_text: 'THE PASSENGERS\n승객들\n\nIdea, design e sviluppo\nAgonyApp\n\nGrafica, suono e musica generati proceduralmente.\n\nIspirato agli "8-like" e al film del sottopasso infinito.\n\nCreato da AgonyApp',
    ann: ['이번 역은 망각, 망각역입니다.', 'Questa stazione è Manggak.'],
    annWeird: ['승객 여러분, 뒤를 돌아보지 마십시오.', 'Signori passeggeri, non guardate dietro di voi.'],
    annGuilt: ['무장한 남성이 통로에 있습니다. 노란 우비.', 'Un uomo armato è nel sottopasso. Impermeabile giallo.'],
    annGuilt2: ['그를 보면 신고하십시오. 112.', 'Se lo vedete, chiamate il 112.'],
    stair: 'Le scale salgono verso la luce.',
  },
  en: {
    title: 'THE PASSENGERS', sub: '승객들 · The Passengers',
    play: 'NEW GAME', cont: 'CONTINUE', notebook: 'NOTEBOOK', endings: 'ENDINGS', options: 'OPTIONS', credits: 'CREDITS', lang: 'LANGUAGE: ENGLISH',
    night: 'NIGHT SHIFT', nightOn: 'Night shift: ON', nightOff: 'Night shift: off',
    warnTitle: 'WARNING',
    warn: 'This game contains graphic violence, blood and disturbing imagery.\nPlay with headphones, in the dark.',
    accept: 'I UNDERSTAND',
    rulesTitle: '안내 · NOTICE TO PASSENGERS',
    rules: ['Observe whoever you meet.', 'If the passenger is not a person, stop them before they reach you.', 'If the passenger is a person, let them pass.', 'If anything else has changed, turn back.', 'Leave through Exit 8.'],
    rulesFoot: 'You have one bullet per loop.',
    go: 'ENTER',
    hintWalk: 'HOLD THE LEFT HALF to walk', hintLook: 'DRAG to look around', rotate: 'Rotate your phone to landscape', hintTurn: '↶ to turn back', hintShoot: 'HOLD THE GUN, release to fire',
    exit: 'Exit', guiltLabel: 'Innocents killed', stopped: 'Anomalies stopped', loopsT: 'Loops walked', timeT: 'Time',
    died: 'YOU DIED', killedBy: 'It got you:', innocent: 'THAT WAS A PERSON.', wrong: 'Something was off.', wrongMissed: 'You didn\'t notice:', wrongNone: 'Nothing was wrong. You should not have turned back.',
    tapCont: 'tap to continue', back: 'BACK', reset: 'Erase all progress', resetQ: 'Tap again to confirm',
    sens: 'Sensitivity', vol: 'Volume', quality: 'Graphics', qLow: 'Light', qHigh: 'Normal',
    nbTitle: 'NOTEBOOK', nbPass: 'Passengers', nbAnom: 'Anomalies', unknown: '???',
    endTitle: 'ENDINGS', menu: 'MENU', pause: 'PAUSED', resume: 'RESUME', quit: 'QUIT TO MENU',
    balance: 'RECORD', madeBy: 'Created by AgonyApp',
    credits_text: 'THE PASSENGERS\n승객들\n\nIdea, design and development\nAgonyApp\n\nArt, sound and music generated procedurally.\n\nInspired by the "8-likes" and the endless underpass.\n\nCreated by AgonyApp',
    ann: ['이번 역은 망각, 망각역입니다.', 'This station is Manggak.'],
    annWeird: ['승객 여러분, 뒤를 돌아보지 마십시오.', 'Dear passengers, do not look behind you.'],
    annGuilt: ['무장한 남성이 통로에 있습니다. 노란 우비.', 'An armed man is in the underpass. Yellow raincoat.'],
    annGuilt2: ['그를 보면 신고하십시오. 112.', 'If you see him, call 112.'],
    stair: 'The stairs climb toward the light.',
  }
};

// nomi di passanti e anomalie
export const NAMES = {
  worker: ['Impiegato con valigetta', 'Office worker'], student: ['Studentessa', 'Student'], grandpa: ['Anziano con la spesa', 'Old man with groceries'],
  mother: ['Madre col passeggino', 'Mother with stroller'], builder: ['Operaio', 'Construction worker'], tourist: ['Turista', 'Tourist'],
  boydog: ['Ragazzo col cane', 'Boy with dog'], cleaner: ['Addetta alle pulizie', 'Cleaning lady'], stranger: ['Lo sconosciuto', 'The stranger'], double: ['Il doppio', 'The double'],
  // anomalie passanti
  headback: ['Testa girata all\'indietro', 'Head turned backwards'], briefLeft: ['Valigetta nella mano sbagliata', 'Briefcase in the wrong hand'], smile: ['Sorriso troppo largo', 'Smile too wide'],
  stare: ['Non distoglie mai lo sguardo', 'Never looks away'], humRev: ['Canticchia al contrario', 'Hums backwards'], blueBag: ['Zaino blu invece che rosso', 'Blue backpack instead of red'],
  glide: ['Scivola senza muovere le gambe', 'Glides without moving its legs'], noOnion: ['Il porro è sparito', 'The leek is gone'], limpLeft: ['Zoppica dalla parte sbagliata', 'Limps on the wrong side'],
  strollerAlone: ['Il passeggino avanza da solo', 'The stroller moves on its own'], cry: ['Pianto dal passeggino', 'Crying from the stroller'], tall: ['Troppo alta', 'Too tall'],
  helmetOn: ['Casco in testa, non in mano', 'Helmet on the head, not in hand'], longArms: ['Braccia troppo lunghe', 'Arms too long'], black: ['Occhi neri', 'Black eyes'],
  lookYou: ['Si ferma a guardare te', 'Stops to look at you'], noStop: ['Non si ferma al cartello', 'Doesn\'t stop at the sign'], blank: ['Nessun volto', 'No face'],
  silentDog: ['Il cane non abbaia', 'The dog doesn\'t bark'], dogHeadless: ['Il cane non ha la testa', 'The dog has no head'], boyBack: ['Cammina all\'indietro', 'Walks backwards'],
  trail: ['Lascia una scia rossa', 'Leaves a red trail'], noHead: ['Non ha la testa', 'Has no head'],
  dry: ['L\'ombrello è asciutto', 'The umbrella is dry'], doubleA: ['Indossa il tuo impermeabile', 'Wears your raincoat'],
  // anomalie d'ambiente
  signWrong: ['Numero dell\'uscita sbagliato', 'Wrong exit number'], signUpside: ['Cartello capovolto', 'Sign upside down'], signBack: ['"TORNA INDIETRO" sul cartello', '"TURN BACK" on the sign'], signDrip: ['Il cartello gocciola sangue', 'The sign drips blood'],
  lightOff: ['Una luce spenta', 'A light is off'], lightRed: ['Luce rossa', 'Red light'], lightSync: ['Le luci lampeggiano coi tuoi passi', 'Lights flicker with your steps'],
  doorAjar: ['Porta socchiusa', 'Door left ajar'], doorKnob: ['Maniglia al centro della porta', 'Handle in the middle of the door'], doorKnock: ['Bussano dall\'interno', 'Knocking from inside'], doorExtra: ['Una porta in più', 'An extra door'],
  posterEyes: ['Il volto sul poster ti segue', 'The poster face follows you'], posterScream: ['Il poster urla', 'The poster screams'], posterCorridor: ['Il poster mostra questo corridoio', 'The poster shows this corridor'],
  missingYou: ['Il manifesto "scomparso" sei tu', 'The missing person is you'], long: ['Il corridoio è più lungo', 'The corridor is longer'], lowCeil: ['Il soffitto è più basso', 'The ceiling is lower'],
  camTrack: ['La telecamera ti segue', 'The camera follows you'], tactileRed: ['La striscia tattile è rossa', 'The tactile strip is red'], ledBehind: ['Il tabellone: "DIETRO DI TE"', 'The board: "BEHIND YOU"'],
  vendRed: ['Distributore: tutte rosse', 'Vending machine: all red'], vendFace: ['Un volto nel distributore', 'A face in the vending machine'], mapEights: ['La mappa è piena di 8', 'The map is full of 8s'],
  stepEcho: ['I passi rispondono in ritardo', 'Your steps echo late'], announce: ['L\'annuncio è sbagliato', 'The announcement is wrong'],
  cMoved: ['Un cadavere si è spostato', 'A body has moved'], cEyes: ['Un cadavere ti guarda', 'A body is watching you'], cYou: ['Un cadavere ha il tuo impermeabile', 'A body wears your raincoat'],
  cMissing: ['Manca un cadavere', 'A body is missing'], cExtra: ['Un cadavere in più', 'An extra body'], cPhone: ['Squilla il telefono di un cadavere', 'A dead man\'s phone rings'],
  cLine: ['I corpi sono in fila', 'The bodies are lined up'], cBreath: ['Un cadavere respira', 'A body is breathing'],
};

export const ENDINGS = {
  exit: {
    name: ['USCITA', 'EXIT'],
    lines: {
      it: ['Sali le scale.', 'L\'aria è fredda. È mattina.', 'Uno schermo nella vetrina di un negozio trasmette il telegiornale.', '"SPARATORIA NEL SOTTOPASSO DI MANGGAK. IL SOSPETTATO È FUGGITO."', 'Sullo schermo c\'è una foto sgranata.', 'Un impermeabile giallo.', 'Sei tu.'],
      en: ['You climb the stairs.', 'The air is cold. It\'s morning.', 'A screen in a shop window shows the news.', '"SHOOTING IN MANGGAK UNDERPASS. SUSPECT AT LARGE."', 'There is a grainy photo on the screen.', 'A yellow raincoat.', 'It\'s you.'] }
  },
  massacre: {
    name: ['MASSACRO', 'MASSACRE'],
    lines: {
      it: ['Le scale finiscono contro un muro di scudi.', 'Torce. Urla in coreano.', 'Su un monitor della polizia vedi il corridoio, ripreso dalle telecamere.', 'Un uomo con un impermeabile giallo cammina verso di loro.', 'Sul loro cartello c\'è scritto:', '"Se il passante non è una persona, fermalo."', 'Senti lo sparo. Non lo vedi.'],
      en: ['The stairs end against a wall of riot shields.', 'Flashlights. Shouting in Korean.', 'On a police monitor you see the corridor, from the cameras.', 'A man in a yellow raincoat walks toward them.', 'Their sign reads:', '"If the passenger is not a person, stop them."', 'You hear the shot. You don\'t see it.'] }
  },
  clean: {
    name: ['MANI PULITE', 'CLEAN HANDS'],
    lines: {
      it: ['Sali le scale.', 'In cima c\'è un angolo. Un corridoio. Un cartello giallo.', '0번 출구 · Uscita 0.', 'Sotto, un foglio nuovo, scritto a mano:', '"Grazie. Ora tocca a te osservare."', 'Ti siedi davanti ai monitor.', 'Sul primo, un passeggero entra nel corridoio.'],
      en: ['You climb the stairs.', 'At the top there is a corner. A corridor. A yellow sign.', 'Exit 0.', 'Below it, a new handwritten note:', '"Thank you. Now it\'s your turn to watch."', 'You sit down in front of the monitors.', 'On the first one, a passenger enters the corridor.'] }
  },
  secret: {
    name: ['IL PASSANTE', 'THE PASSENGER'],
    lines: {
      it: ['Lo sconosciuto ti aspetta in cima alle scale.', 'L\'ombrello gocciola ancora.', '"Sei l\'unico che mi ha lasciato passare."', 'Ti porge la sua pistola. Poi la tua.', 'Ora hai due colpi e nessun corridoio.', 'Scendi dall\'altra parte.', 'All\'Uscita 0 c\'è un uomo con un impermeabile giallo.', 'Stai camminando verso di lui.'],
      en: ['The stranger waits at the top of the stairs.', 'His umbrella is still dripping.', '"You\'re the only one who let me pass."', 'He hands you his gun. Then yours.', 'Now you have two bullets and no corridor.', 'You go down the other side.', 'At Exit 0 there is a man in a yellow raincoat.', 'You are walking toward him.'] }
  }
};
