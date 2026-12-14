(function() {
  const content = window.ADVENTURE_CONTENT;
  let stage = content.stages['first-coast-battle'];
  let currentEnemy = null;
  const hiraganaIsland = content.islands.find(island => island.id === stage.islandId);
  const regularStageIds = content.regularStageIds;
  const starStorageKey = `kana-quest-progress-v${content.version}`;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const cosmeticCatalog = [
    { id: 'sakura-cloak', name: 'Manto Sakura', slot: 'outfit', cost: 2, asset: 'assets/cosmetics/sakura-cloak-v2.png', description: 'Manto rosa com flores e borda dourada' },
    { id: 'ocean-kimono', name: 'Quimono Oceano', slot: 'outfit', cost: 2, asset: 'assets/cosmetics/ocean-kimono-v2.png', description: 'Quimono azul com ondas bordadas' },
    { id: 'star-armor', name: 'Armadura Estelar', slot: 'outfit', cost: 3, asset: 'assets/cosmetics/star-armor-v2.png', description: 'Peitoral violeta com detalhes dourados' },
    { id: 'leaf-crown', name: 'Coroa de Folhas', slot: 'hat', cost: 1, asset: 'assets/cosmetics/leaf-crown-v2.png', description: 'Coroa de folhas de papel' },
    { id: 'fox-ears', name: 'Orelhas de Raposa', slot: 'hat', cost: 2, asset: 'assets/cosmetics/fox-ears-v2.png', description: 'Orelhas de raposa com faixa' },
    { id: 'oni-horns', name: 'Chifres de Oni', slot: 'hat', cost: 2, asset: 'assets/cosmetics/oni-horns-v2.png', description: 'Par de chifres claros com faixa' }
  ];
  const cosmeticById = Object.fromEntries(cosmeticCatalog.map(item => [item.id, item]));
  const wardrobeHeroes = [
    { id: 'swordsman', name: 'Espadachim' },
    { id: 'mage', name: 'Maga' },
    { id: 'guardian', name: 'Guardião' }
  ];
  let selectedWardrobeHero = wardrobeHeroes[0].id;
  const screens = {
    islands: document.getElementById('islandScreen'),
    stage: document.getElementById('stageScreen'),
    battle: document.getElementById('battleScreen')
  };

  const ui = {
    starCount: document.getElementById('starCount'),
    mapStarCount: document.getElementById('mapStarCount'),
    stageNodes: document.getElementById('stageNodes'),
    stageNote: document.getElementById('stageNote'),
    stageDetailsModal: document.getElementById('stageDetailsModal'),
    stageDetailsNumber: document.getElementById('stageDetailsNumber'),
    stageDetailsTitle: document.getElementById('stageDetailsTitle'),
    stageDetailsKana: document.getElementById('stageDetailsKana'),
    stageDetailsCombo: document.getElementById('stageDetailsCombo'),
    stageDetailsTime: document.getElementById('stageDetailsTime'),
    targetSequence: document.getElementById('targetSequence'),
    timerLabel: document.getElementById('timerLabel'),
    comboLabel: document.getElementById('comboLabel'),
    optionCards: document.getElementById('optionCards'),
    feedback: document.getElementById('battleFeedback'),
    enemyHealthBar: document.getElementById('enemyHealthBar'),
    enemyHealthLabel: document.getElementById('enemyHealthLabel'),
    enemyNameLabel: document.getElementById('enemyNameLabel'),
    arena: document.querySelector('.arena'),
    enemyActor: document.querySelector('.enemy-fighter'),
    enemySprite: document.getElementById('enemySprite'),
    playerActor: document.querySelector('.player-fighter'),
    playerHeroes: [...document.querySelectorAll('.player-hero')],
    wardrobePreviewHeroes: [...document.querySelectorAll('.preview-hero')],
    lifeDisplay: document.getElementById('lifeDisplay'),
    wardrobe: document.getElementById('wardrobeBackdrop'),
    wardrobeItems: document.getElementById('wardrobeItems'),
    wardrobeHeroTabs: document.getElementById('wardrobeHeroTabs'),
    wardrobeAvailableStars: document.getElementById('wardrobeAvailableStars'),
    wardrobeStarBalance: document.getElementById('wardrobeStarBalance'),
    wardrobeStatus: document.getElementById('wardrobeStatus'),
    roundLabel: document.getElementById('roundLabel'),
    enemyAction: document.getElementById('enemyAction'),
    modal: document.getElementById('battleModal'),
    resultIcon: document.getElementById('resultIcon'),
    resultEyebrow: document.getElementById('resultEyebrow'),
    resultTitle: document.getElementById('resultTitle'),
    resultMessage: document.getElementById('resultMessage'),
    resultAttacks: document.getElementById('resultAttacks'),
    resultDuration: document.getElementById('resultDuration'),
    resultRecord: document.getElementById('resultRecord'),
    nextStageButton: document.getElementById('nextStage'),
    retryStage: document.getElementById('retryStage'),
    earnedStar: document.getElementById('earnedStar'),
    soundManager: document.getElementById('soundManagerBackdrop'),
    openSoundManager: document.getElementById('openSoundManager'),
    closeSoundManager: document.getElementById('closeSoundManager'),
    soundChannels: {
      music: { input: document.getElementById('soundMusicVolume'), output: document.getElementById('soundMusicVolumeValue') },
      effects: { input: document.getElementById('soundEffectsVolume'), output: document.getElementById('soundEffectsVolumeValue') },
      interface: { input: document.getElementById('soundInterfaceVolume'), output: document.getElementById('soundInterfaceVolumeValue') }
    }
  };

  // Keep the result dialog outside the battle app, whose mobile layout clips overflow.
  document.body.appendChild(ui.modal);
  document.body.appendChild(ui.stageDetailsModal);

  let audioContext = null;
  let musicGain = null;
  let effectsGain = null;
  let interfaceGain = null;
  const musicBuffers = { menu: null, battle: null };
  const musicBufferLoading = { menu: false, battle: false };
  const musicBufferFailed = { menu: false, battle: false };
  let musicSource = null;
  let activeMusicKey = null;
  let pausedTimerRemaining = null;
  let pausedTransitionRemaining = null;
  let pendingTransitionCallback = null;
  let pendingTransitionDeadline = 0;
  let stageStartedAt = 0;
  let stagePausedTimeMs = 0;
  let soundManagerOpenedAt = 0;
  let previousSettingsFocus = null;
  let soundManagerInertScreen = null;
  let soundManagerOpen = false;
  const soundSettingsStorageKey = 'kana-quest-sound-settings-v2';
  const savedSoundSettings = loadSoundSettings();
  const musicAssetPromises = {
    menu: fetch('assets/menu-music.mp3')
      .then(response => { if (!response.ok) throw new Error('Falha ao carregar música do menu.'); return response.arrayBuffer(); })
      .catch(() => null),
    battle: fetch('assets/MUSICA.mp3')
      .then(response => { if (!response.ok) throw new Error('Falha ao carregar música de combate.'); return response.arrayBuffer(); })
      .catch(() => null)
  };
  const soundController = {
    enabled: savedSoundSettings.enabled,
    volumes: savedSoundSettings.volumes,
    musicFallbacks: {
      menu: new Audio('assets/menu-music.mp3'),
      battle: new Audio('assets/MUSICA.mp3')
    },
    samples: {
      seal: new Audio('assets/Acerto.mp3'),
      finisher: new Audio('assets/Final.mp3')
    },
    interfaceSample: new Audio('assets/interface-click.mp3'),
    apply() {
      const levels = {
        music: this.enabled ? this.volumes.music : 0,
        effects: this.enabled ? this.volumes.effects : 0,
        interface: this.enabled ? this.volumes.interface : 0
      };
      if (audioContext) {
        if (musicGain) musicGain.gain.setTargetAtTime(levels.music, audioContext.currentTime, 0.025);
        if (effectsGain) effectsGain.gain.setTargetAtTime(levels.effects, audioContext.currentTime, 0.025);
        if (interfaceGain) interfaceGain.gain.setTargetAtTime(levels.interface, audioContext.currentTime, 0.025);
      }
      Object.entries(this.samples).forEach(([name, sample]) => {
        sample.volume = Math.min(1, levels.effects * (name === 'finisher' ? 1.4 : 1));
      });
      this.interfaceSample.volume = levels.interface;
      Object.values(this.musicFallbacks).forEach(sample => { sample.volume = levels.music; });
    },
    save() {
      try {
        localStorage.setItem(soundSettingsStorageKey, JSON.stringify({ enabled: this.enabled, volumes: this.volumes }));
      } catch (_) {
        // Audio preferences remain usable if storage is unavailable.
      }
    },
    setEnabled(enabled) {
      this.enabled = Boolean(enabled);
      this.apply();
      this.save();
      if (!this.enabled) this.stopSamples();
      this.syncMusic();
    },
    setVolume(channel, volume) {
      this.volumes[channel] = Math.max(0, Math.min(1, Number(volume) || 0));
      this.apply();
      this.save();
      this.syncMusic();
    },
    play(name) {
      if (!this.enabled || this.volumes.effects <= 0) return;
      const sample = this.samples[name];
      if (!sample) return;
      sample.volume = Math.min(1, this.volumes.effects * (name === 'finisher' ? 1.4 : 1));
      sample.pause();
      try { sample.currentTime = 0; } catch (_) {}
      const playback = sample.play();
      if (playback && typeof playback.catch === 'function') playback.catch(() => {});
    },
    stopSamples() {
      Object.values(this.samples).forEach(sample => {
        sample.pause();
        try { sample.currentTime = 0; } catch (_) {}
      });
      this.interfaceSample.pause();
      try { this.interfaceSample.currentTime = 0; } catch (_) {}
    },
    playInterface() {
      if (!this.enabled || this.volumes.interface <= 0) return;
      this.interfaceSample.pause();
      try { this.interfaceSample.currentTime = 0; } catch (_) {}
      const playback = this.interfaceSample.play();
      if (playback && typeof playback.catch === 'function') playback.catch(() => {});
    },
    syncMusic() {
      const track = !screens.battle.classList.contains('hidden')
        ? 'battle'
        : (!screens.stage.classList.contains('hidden') || !screens.islands.classList.contains('hidden') ? 'menu' : null);
      const shouldPlay = this.enabled && this.volumes.music > 0 && track !== null;
      if (!shouldPlay) {
        if (musicSource) {
          try { musicSource.stop(); } catch (_) {}
          musicSource.disconnect();
          musicSource = null;
        }
        Object.values(this.musicFallbacks).forEach(sample => sample.pause());
        activeMusicKey = null;
        return;
      }
      if (activeMusicKey !== track) {
        if (musicSource) {
          try { musicSource.stop(); } catch (_) {}
          musicSource.disconnect();
          musicSource = null;
        }
        Object.entries(this.musicFallbacks).forEach(([key, sample]) => {
          sample.pause();
          if (key !== track) { try { sample.currentTime = 0; } catch (_) {} }
        });
        activeMusicKey = track;
      }
      if (audioContext && audioContext.state === 'suspended') audioContext.resume().catch(() => {});
      if (musicBuffers[track] && audioContext && !musicSource) {
        const source = audioContext.createBufferSource();
        musicSource = source;
        source.buffer = musicBuffers[track];
        source.loop = true;
        source.connect(musicGain || audioContext.destination);
        source.onended = () => { if (musicSource === source) musicSource = null; };
        source.start();
        this.musicFallbacks[track].pause();
        return;
      }
      if (musicBufferFailed[track]) {
        const playback = this.musicFallbacks[track].play();
        if (playback && typeof playback.catch === 'function') playback.catch(() => {});
      } else if (!musicBuffers[track] && !musicBufferLoading[track] && audioContext) {
        musicBufferLoading[track] = true;
        musicAssetPromises[track]
          .then(data => { if (!data) throw new Error('A faixa não pôde ser carregada.'); return audioContext.decodeAudioData(data.slice(0)); })
          .then(buffer => { musicBuffers[track] = buffer; this.syncMusic(); })
          .catch(() => {
            musicBufferFailed[track] = true;
            this.syncMusic();
          })
          .finally(() => { musicBufferLoading[track] = false; });
      }
    }
  };
  Object.values(soundController.musicFallbacks).forEach(sample => {
    sample.loop = true;
    sample.preload = 'auto';
    sample.load();
  });
  Object.values(soundController.samples).forEach(sample => {
    sample.preload = 'auto';
    sample.volume = soundController.enabled
      ? Math.min(1, soundController.volumes.effects * (sample === soundController.samples.finisher ? 1.4 : 1))
      : 0;
    sample.load();
  });
  soundController.interfaceSample.preload = 'auto';
  soundController.interfaceSample.volume = soundController.enabled ? soundController.volumes.interface : 0;
  soundController.interfaceSample.load();
  let progress = loadProgress();
  let timerInterval = null;
  let pendingTransitionTimeout = null;
  let deadline = 0;
  let sequenceTimeLimit = 0;
  let inputAnimating = false;
  let lives = stage.initialLives;
  let displayedLives = stage.initialLives;
  let enemyHealth = stage.enemyHealth;
  let currentSequence = [];
  let stepIndex = 0;
  let attackCount = 1;
  let locked = false;
  let lastWrongAnswer = false;
  let completedSequenceStreak = 0;
  let bestComboThisRun = 0;
  let finisherSoundDurationMs = 0;
  let selectedStageId = stage.id;
  let stageDetailReturnFocus = null;
  let spriteAssetsReady = false;
  const failedSpriteAssets = new Set();
  const preloadedSprites = new Map();

  const playerPoses = {
    idle: 'idle', hit1: 'hit1', hit2: 'hit2', hit3: 'hit3', damaged: 'damaged', finisher: 'finisher', defeated: 'defeated'
  };
  const heroMirrorForRightFacing = {
    swordsman: { idle: true, hit1: false, hit2: false, hit3: false, damaged: true, finisher: false, defeated: true },
    mage: { idle: true, hit1: true, hit2: true, hit3: true, damaged: true, finisher: true, defeated: true },
    guardian: { idle: true, hit1: false, hit2: false, hit3: false, damaged: false, finisher: false, defeated: false }
  };
  const heroPoseAssets = Object.fromEntries(wardrobeHeroes.map(hero => [hero.id,
    Object.fromEntries(Object.values(playerPoses).map(pose => [pose, `assets/heroes/${hero.id}-${pose}.png`]))
  ]));

  function preloadSprite(source) {
    const image = new Image();
    image.decoding = 'async';
    preloadedSprites.set(source, image);
    return new Promise(resolve => {
      let settled = false;
      const finish = loaded => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timeout);
        if (!loaded) failedSpriteAssets.add(source);
        resolve(loaded);
      };
      const timeout = window.setTimeout(() => finish(false), 12000);
      image.onload = () => {
        if (typeof image.decode === 'function') {
          image.decode().then(() => finish(true), () => finish(image.naturalWidth > 0));
        } else {
          finish(true);
        }
      };
      image.onerror = () => finish(false);
      image.src = source;
      if (image.complete) finish(image.naturalWidth > 0);
    });
  }

  function preloadAdventureSprites() {
    const sources = new Set([...wardrobeHeroes.flatMap(hero => Object.values(heroPoseAssets[hero.id])), ...cosmeticCatalog.map(item => item.asset), 'assets/party-sprite.webp', 'assets/oni-sprite.webp']);
    Object.values(content.stages).forEach(configuredStage => {
      Object.values(configuredStage.enemies).forEach(enemy => {
        sources.add(enemy.sprite);
        Object.values(enemy.poses).forEach(source => sources.add(source));
      });
    });
    return Promise.all([...sources].map(preloadSprite)).then(() => {
      spriteAssetsReady = true;
      ui.stageNote.textContent = failedSpriteAssets.size
        ? 'Alguns sprites não carregaram. Conclua sem perder vida para ganhar a estrela; as 12 estrelas liberam o desafio secreto.'
        : 'Conclua sem perder vida para ganhar a estrela. As 12 estrelas liberam o desafio secreto.';
      ui.stageNote.classList.toggle('warning', failedSpriteAssets.size > 0);
      updateProgressDisplay();
    });
  }

  function setPlayerPose(pose) {
    const state = playerPoses[pose] || playerPoses.idle;
    ui.playerActor.dataset.pose = pose;
    const missingIdle = ui.playerHeroes.some(character => failedSpriteAssets.has(heroPoseAssets[character.dataset.hero]?.idle));
    ui.playerActor.classList.toggle('single-party-fallback', missingIdle);
    ui.playerHeroes.forEach((character, index) => {
      const heroId = character.dataset.hero;
      let source = heroPoseAssets[heroId]?.[state] || heroPoseAssets[heroId]?.idle;
      const image = character.querySelector('.hero-sprite');
      if (missingIdle) source = index === 0 ? 'assets/party-pose-1.webp' : source;
      else if (failedSpriteAssets.has(source)) source = heroPoseAssets[heroId]?.idle;
      if (source && !image.getAttribute('src').endsWith(source)) image.src = source;
    });
    renderEquippedGear(state);
  }

  function setEnemyPose(pose) {
    let source = currentEnemy?.poses?.[pose] || currentEnemy?.sprite;
    if (failedSpriteAssets.has(source)) source = currentEnemy?.sprite;
    if (failedSpriteAssets.has(source)) source = 'assets/oni-sprite.webp';
    ui.enemyActor.classList.toggle('boss-stunned', Boolean(stage.isBoss && pose === 'defeated'));
    if (source && !ui.enemySprite.getAttribute('src').endsWith(source)) {
      ui.enemySprite.src = source;
    }
  }

  function loadProgress() {
    try {
      const value = JSON.parse(localStorage.getItem(starStorageKey) || '{}');
      const savedProgress = {
        stars: 0,
        spentStars: Math.max(0, Number(value.spentStars) || 0),
        unlockedCosmetics: Array.isArray(value.unlockedCosmetics)
          ? [...new Set(value.unlockedCosmetics.filter(id => cosmeticById[id]))]
          : [],
        equippedCosmetics: Object.fromEntries(wardrobeHeroes.map(hero => [hero.id, { outfit: null, hat: null }])),
        completedStages: Array.isArray(value.completedStages) ? [...new Set(value.completedStages)] : [],
        perfectStages: Array.isArray(value.perfectStages) ? [...new Set(value.perfectStages)] : [],
        records: {}
      };
      const equipped = value.equippedCosmetics && typeof value.equippedCosmetics === 'object' ? value.equippedCosmetics : {};
      wardrobeHeroes.forEach(hero => {
        const heroGear = equipped[hero.id] && typeof equipped[hero.id] === 'object' ? equipped[hero.id] : {};
        ['outfit', 'hat'].forEach(slot => {
          const id = heroGear[slot];
          if (cosmeticById[id]?.slot === slot && savedProgress.unlockedCosmetics.includes(id)) savedProgress.equippedCosmetics[hero.id][slot] = id;
        });
      });
      savedProgress.perfectStages = savedProgress.perfectStages.filter(id => content.stages[id]);
      savedProgress.completedStages = savedProgress.completedStages.filter(id => content.stages[id]);
      Object.entries(value.records && typeof value.records === 'object' ? value.records : {}).forEach(([id, record]) => {
        if (!content.stages[id] || !record || typeof record !== 'object') return;
        const attacks = Number(record.attacks);
        const durationMs = Number(record.durationMs);
        if (Number.isInteger(attacks) && attacks > 0 && Number.isFinite(durationMs) && durationMs >= 0) {
          savedProgress.records[id] = { attacks, durationMs, bestCombo: Math.max(0, Number(record.bestCombo) || 0) };
        }
      });
      savedProgress.stars = savedProgress.perfectStages.length;
      savedProgress.spentStars = Math.min(savedProgress.spentStars, savedProgress.stars);
      return savedProgress;
    } catch (_) {
      return { stars: 0, spentStars: 0, unlockedCosmetics: [], equippedCosmetics: Object.fromEntries(wardrobeHeroes.map(hero => [hero.id, { outfit: null, hat: null }])), completedStages: [], perfectStages: [], records: {} };
    }
  }

  function saveProgress() {
    try {
      progress.stars = progress.perfectStages.length;
      localStorage.setItem(starStorageKey, JSON.stringify(progress));
    } catch (_) {
      // A fase continua jogável se o navegador bloquear armazenamento.
    }
  }

  function availableStars() {
    return Math.max(0, progress.stars - progress.spentStars);
  }

  const gearAnchors = {
    swordsman: { outfit: [106, 190, 236, 184], hat: [105, 4, 242, 150] },
    mage: { outfit: [106, 172, 236, 174], hat: [99, -8, 246, 162] },
    guardian: { outfit: [105, 184, 240, 176], hat: [100, 0, 244, 164] }
  };
  const gearPoseOffsets = {
    swordsman: {
      hit1: { outfit: [0, -4], hat: [0, -3] }, hit2: { outfit: [0, 2], hat: [0, 4] }, hit3: { outfit: [0, -5], hat: [0, -8] },
      damaged: { outfit: [0, 8], hat: [0, 8] }, finisher: { outfit: [0, 8], hat: [0, -8] }, defeated: { outfit: [90, 70], hat: [-80, 160] }
    },
    mage: {
      hit1: { outfit: [0, -3], hat: [0, -2] }, hit2: { outfit: [0, -3], hat: [0, -2] }, hit3: { outfit: [0, 0], hat: [0, 4] },
      damaged: { outfit: [0, 8], hat: [0, 12] }, finisher: { outfit: [0, 3], hat: [0, -6] }, defeated: { outfit: [0, 22], hat: [0, 12] }
    },
    guardian: {
      hit1: { outfit: [0, -3], hat: [0, -2] }, hit2: { outfit: [0, 0], hat: [0, 0] }, hit3: { outfit: [0, 4], hat: [0, -3] },
      damaged: { outfit: [0, 12], hat: [0, 18] }, finisher: { outfit: [0, -8], hat: [0, -4] }, defeated: { outfit: [0, 18], hat: [0, 42] }
    }
  };

  function renderHeroGear(character, pose = 'idle') {
    const heroId = character.dataset.hero;
    const mirror = heroMirrorForRightFacing[heroId]?.[pose] ?? true;
    character.querySelectorAll('.hero-sprite, .gear-overlay').forEach(layer => {
      layer.dataset.mirror = String(mirror);
    });
    if (character.closest('.single-party-fallback')) {
      character.querySelectorAll('.gear-overlay').forEach(overlay => overlay.replaceChildren());
      return;
    }
    ['outfit', 'hat'].forEach(slot => {
      const overlay = character.querySelector(`.${slot}-overlay`);
      const item = cosmeticById[progress.equippedCosmetics[heroId]?.[slot]];
      if (!overlay) return;
      if (!item || failedSpriteAssets.has(item.asset)) {
        overlay.replaceChildren();
        return;
      }
      const [baseX, baseY, width, height] = gearAnchors[heroId][slot];
      const [offsetX, offsetY] = gearPoseOffsets[heroId][pose]?.[slot] || [0, 0];
      const image = document.createElementNS('http://www.w3.org/2000/svg', 'image');
      image.setAttribute('href', item.asset);
      image.setAttribute('x', baseX + offsetX);
      image.setAttribute('y', baseY + offsetY);
      image.setAttribute('width', width);
      image.setAttribute('height', height);
      image.setAttribute('preserveAspectRatio', 'xMidYMid meet');
      overlay.replaceChildren(image);
    });
  }

  function renderEquippedGear(pose = 'idle') {
    ui.playerHeroes.forEach(character => renderHeroGear(character, pose));
    ui.wardrobePreviewHeroes.forEach(character => renderHeroGear(character, 'idle'));
  }

  function renderWardrobeItems() {
    if (!ui.wardrobeItems) return;
    ui.wardrobeItems.replaceChildren();
    ui.wardrobeHeroTabs.replaceChildren();
    wardrobeHeroes.forEach(hero => {
      const tab = document.createElement('button');
      tab.type = 'button';
      tab.className = `wardrobe-hero-tab${selectedWardrobeHero === hero.id ? ' selected' : ''}`;
      tab.textContent = hero.name;
      tab.setAttribute('aria-pressed', String(selectedWardrobeHero === hero.id));
      tab.addEventListener('click', () => {
        selectedWardrobeHero = hero.id;
        ui.wardrobeStatus.textContent = `Personalizando: ${hero.name}.`;
        renderWardrobeItems();
      });
      ui.wardrobeHeroTabs.appendChild(tab);
    });
    [['outfit', 'Roupas'], ['hat', 'Chapéus']].forEach(([slot, title]) => {
      const group = document.createElement('section');
      group.className = 'wardrobe-group';
      const heading = document.createElement('h3');
      heading.textContent = title;
      group.appendChild(heading);
      const grid = document.createElement('div');
      grid.className = 'wardrobe-grid';
      cosmeticCatalog.filter(item => item.slot === slot).forEach(item => {
        const owned = progress.unlockedCosmetics.includes(item.id);
        const equipped = progress.equippedCosmetics[selectedWardrobeHero][slot] === item.id;
        const card = document.createElement('article');
        card.className = `wardrobe-item${equipped ? ' equipped' : ''}`;
        const icon = document.createElement('span');
        icon.className = 'wardrobe-item-icon';
        icon.setAttribute('aria-hidden', 'true');
        const art = document.createElement('img');
        art.src = item.asset;
        art.alt = '';
        art.loading = 'lazy';
        icon.appendChild(art);
        const copy = document.createElement('div');
        copy.className = 'wardrobe-item-copy';
        const name = document.createElement('strong');
        name.textContent = item.name;
        const description = document.createElement('small');
        description.textContent = owned ? item.description : `${item.cost} ★`;
        copy.append(name, description);
        const action = document.createElement('button');
        action.type = 'button';
        action.dataset.cosmeticId = item.id;
        action.textContent = equipped ? 'Em uso' : owned ? 'Equipar' : `Desbloquear · ${item.cost} ★`;
        action.disabled = equipped || (!owned && availableStars() < item.cost);
        action.addEventListener('click', () => purchaseOrEquipCosmetic(item));
        card.append(icon, copy, action);
        grid.appendChild(card);
      });
      group.appendChild(grid);
      const clearSlot = document.createElement('button');
      clearSlot.type = 'button';
      clearSlot.className = 'wardrobe-clear-slot';
      clearSlot.textContent = slot === 'outfit' ? 'Usar roupa original' : 'Remover chapéu extra';
      clearSlot.disabled = !progress.equippedCosmetics[selectedWardrobeHero][slot];
      clearSlot.addEventListener('click', () => {
        progress.equippedCosmetics[selectedWardrobeHero][slot] = null;
        saveProgress();
        ui.wardrobeStatus.textContent = `${title} original restaurado para ${wardrobeHeroes.find(hero => hero.id === selectedWardrobeHero)?.name || 'o herói'}.`;
        updateProgressDisplay();
      });
      group.appendChild(clearSlot);
      ui.wardrobeItems.appendChild(group);
    });
  }

  function purchaseOrEquipCosmetic(item) {
    const owned = progress.unlockedCosmetics.includes(item.id);
    if (!owned) {
      if (availableStars() < item.cost) {
        ui.wardrobeStatus.textContent = 'Conquiste mais estrelas para desbloquear este item.';
        return;
      }
      progress.spentStars += item.cost;
      progress.unlockedCosmetics.push(item.id);
    }
    progress.equippedCosmetics[selectedWardrobeHero][item.slot] = item.id;
    saveProgress();
    const heroName = wardrobeHeroes.find(hero => hero.id === selectedWardrobeHero)?.name || 'Herói';
    ui.wardrobeStatus.textContent = `${item.name} equipado em ${heroName}.`;
    updateProgressDisplay();
  }

  let wardrobeReturnFocus = null;
  function openWardrobe() {
    wardrobeReturnFocus = document.activeElement;
    ui.wardrobeStatus.textContent = '';
    updateProgressDisplay();
    ui.wardrobe.classList.remove('hidden');
    document.getElementById('closeWardrobe').focus();
  }

  function closeWardrobe(restoreFocus = true) {
    if (!ui.wardrobe || ui.wardrobe.classList.contains('hidden')) return;
    ui.wardrobe.classList.add('hidden');
    if (restoreFocus && wardrobeReturnFocus instanceof HTMLElement) wardrobeReturnFocus.focus();
  }

  function loadSoundSettings() {
    try {
      const settings = JSON.parse(localStorage.getItem(soundSettingsStorageKey)
        || localStorage.getItem('kana-quest-sound-settings-v1') || '{}');
      const legacyVolume = Number(settings.volume);
      const defaults = { music: 0.7, effects: 0.7, interface: 0.35 };
      const stored = settings.volumes || {};
      const volumes = Object.fromEntries(Object.entries(defaults).map(([channel, fallback]) => {
        const value = Number(stored[channel] ?? (channel !== 'interface' && Number.isFinite(legacyVolume) ? legacyVolume : fallback));
        return [channel, Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : fallback];
      }));
      return {
        enabled: settings.enabled !== false,
        volumes
      };
    } catch (_) {
      return { enabled: true, volumes: { music: 0.7, effects: 0.7, interface: 0.35 } };
    }
  }

  function showScreen(name) {
    closeWardrobe(false);
    if (soundManagerOpen) closeSoundManager();
    stopTimer();
    inputAnimating = false;
    const app = document.querySelector('.adventure-app');
    app.classList.toggle('showing-islands', name === 'islands');
    app.classList.toggle('showing-stage-map', name === 'stage');
    app.classList.toggle('showing-battle', name === 'battle');
    if (pendingTransitionTimeout !== null) {
      window.clearTimeout(pendingTransitionTimeout);
      pendingTransitionTimeout = null;
    }
    pendingTransitionCallback = null;
    pendingTransitionDeadline = 0;
    Object.entries(screens).forEach(([key, screen]) => {
      screen.classList.toggle('hidden', key !== name);
    });
    soundController.syncMusic();
    ui.modal.classList.add('hidden');
  }

  function animateActor(actor, state) {
    actor.classList.remove('attack-windup', 'attack-lunge', 'recoil', 'damaged', 'counter-attack', 'blocking', 'cut');
    void actor.offsetWidth;
    actor.classList.add(state);
  }

  function showIslands() {
    updateProgressDisplay();
    showScreen('islands');
  }

  function showStageMap() {
    updateProgressDisplay();
    showScreen('stage');
  }

  function updateProgressDisplay() {
    ui.starCount.textContent = progress.stars;
    ui.mapStarCount.textContent = progress.stars;
    const availableStars = Math.max(0, progress.stars - progress.spentStars);
    ui.wardrobeStarBalance.textContent = `${availableStars} ★`;
    ui.wardrobeAvailableStars.textContent = availableStars;
    renderStageNodes();
    renderEquippedGear();
    renderWardrobeItems();
  }

  function renderStageNodes() {
    ui.stageNodes.replaceChildren();
    const allRegularStagesPerfect = regularStageIds.every(id => progress.perfectStages.includes(id));
    hiraganaIsland.stages.forEach((mapStage, index) => {
      const listItem = document.createElement('li');
      listItem.className = 'stage-node-wrap';
      listItem.style.setProperty('--node-x', mapStage.x);
      listItem.style.setProperty('--node-y', mapStage.y);

      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'stage-node';
      const stageLabel = document.createElement('span');
      stageLabel.className = 'stage-node-label';
      stageLabel.textContent = mapStage.number;
      button.appendChild(stageLabel);
      const isPlayable = Boolean(mapStage.stageId && content.stages[mapStage.stageId]);
      const wasPerfect = Boolean(mapStage.stageId && progress.perfectStages.includes(mapStage.stageId));
      const wasCompleted = Boolean(mapStage.stageId && progress.completedStages.includes(mapStage.stageId));
      const isSecret = mapStage.type === 'secret';
      const unlocked = isSecret
        ? allRegularStagesPerfect
        : index === 0 || wasCompleted || progress.completedStages.includes(hiraganaIsland.stages[index - 1]?.stageId);
      button.classList.toggle('boss', mapStage.type === 'boss');
      button.classList.toggle('secret', isSecret);
      button.classList.toggle('unlocked', isSecret && allRegularStagesPerfect);
      const statusIcon = document.createElement('span');
      statusIcon.className = 'stage-status-icon';
      statusIcon.setAttribute('aria-hidden', 'true');
      button.appendChild(statusIcon);
      if (isPlayable && unlocked && spriteAssetsReady) {
        button.classList.add(wasCompleted ? 'completed' : 'available');
        statusIcon.textContent = wasCompleted ? '✓' : '▶';
        button.setAttribute('aria-label', isSecret
          ? 'Desafio secreto, disponível'
          : `Fase ${mapStage.number}${mapStage.type === 'boss' ? ', chefe' : ''}, ${wasCompleted ? 'concluída' : 'disponível'}`);
        button.addEventListener('click', () => showStageDetails(mapStage.stageId, button));
      } else if (isPlayable && unlocked) {
        button.disabled = true;
        button.classList.add('loading');
        statusIcon.textContent = '…';
        button.setAttribute('aria-label', isSecret ? 'Carregando sprites do desafio secreto' : `Carregando sprites da fase ${mapStage.number}`);
      } else {
        button.disabled = true;
        statusIcon.textContent = '🔒';
        if (isSecret) listItem.classList.add('secret-locked');
        button.setAttribute('aria-label', isSecret
          ? 'Desafio secreto bloqueado: conquiste as 12 estrelas da ilha'
          : `Fase ${mapStage.number}${mapStage.type === 'boss' ? ', chefe' : ''}, bloqueada. Conclua a fase ${mapStage.number - 1} para liberar.`);
      }

      const star = document.createElement('span');
      star.className = `node-star${wasPerfect ? '' : ' unearned'}`;
      star.textContent = wasPerfect ? '★' : '☆';
      star.setAttribute('aria-hidden', 'true');
      button.appendChild(star);
      if (button.hasAttribute('aria-label')) {
        const starDescription = wasPerfect ? 'estrela perfeita conquistada' : 'estrela ainda não conquistada';
        button.setAttribute('aria-label', `${button.getAttribute('aria-label')}, ${starDescription}`);
      }
      listItem.appendChild(button);
      ui.stageNodes.appendChild(listItem);
    });
  }

  function showStageDetails(stageId, sourceButton) {
    const selectedStage = content.stages[stageId];
    if (!selectedStage) return;
    selectedStageId = stageId;
    stageDetailReturnFocus = sourceButton || document.activeElement;
    const mapStage = hiraganaIsland.stages.find(item => item.stageId === stageId);
    const record = progress.records[stageId];
    ui.stageDetailsNumber.textContent = `FASE ${mapStage?.number ?? selectedStage.number}${selectedStage.isBoss ? ' · CHEFE' : ''}`;
    ui.stageDetailsTitle.textContent = selectedStage.name;
    ui.stageDetailsKana.textContent = selectedStage.symbols.map(symbol => symbol.kana).join(' ');
    ui.stageDetailsCombo.textContent = record?.bestCombo ? `×${record.bestCombo}` : '—';
    ui.stageDetailsTime.textContent = record ? formatPhaseTime(record.durationMs) : '—';
    ui.stageDetailsModal.classList.remove('hidden');
    document.getElementById('startStageCombat').focus();
  }

  function closeStageDetails() {
    ui.stageDetailsModal.classList.add('hidden');
    if (stageDetailReturnFocus instanceof HTMLElement && stageDetailReturnFocus.isConnected) stageDetailReturnFocus.focus();
    stageDetailReturnFocus = null;
  }

  function ensureAudio() {
    if (!soundController.enabled) return null;
    const AudioContextType = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextType) return null;
    if (!audioContext) {
      audioContext = new AudioContextType();
      musicGain = audioContext.createGain();
      effectsGain = audioContext.createGain();
      interfaceGain = audioContext.createGain();
      musicGain.connect(audioContext.destination);
      effectsGain.connect(audioContext.destination);
      interfaceGain.connect(audioContext.destination);
      soundController.apply();
    }
    if (audioContext.state === 'suspended') {
      audioContext.resume().then(() => {
        soundController.syncMusic();
      }).catch(() => {});
    }
    soundController.syncMusic();
    return audioContext;
  }

  function playTone(frequency, duration = 0.12, waveform = 'sine', volume = 0.12, delay = 0) {
    const context = ensureAudio();
    if (!context) return;
    const startAt = context.currentTime + delay;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = waveform;
    oscillator.frequency.setValueAtTime(frequency, startAt);
    gain.gain.setValueAtTime(0.0001, startAt);
    gain.gain.exponentialRampToValueAtTime(volume, startAt + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);
    oscillator.connect(gain);
    gain.connect(effectsGain || context.destination);
    oscillator.start(startAt);
    oscillator.stop(startAt + duration + 0.02);
  }

  function playSynthDrumHit(accent = false) {
    const context = ensureAudio();
    if (!context) return;
    const now = context.currentTime;
    const oscillator = context.createOscillator();
    const drumGain = context.createGain();
    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(135, now);
    oscillator.frequency.exponentialRampToValueAtTime(48, now + 0.16);
    drumGain.gain.setValueAtTime(0.0001, now);
    drumGain.gain.exponentialRampToValueAtTime(accent ? 0.42 : 0.23, now + 0.008);
    drumGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.19);
    oscillator.connect(drumGain);
    drumGain.connect(effectsGain || context.destination);
    oscillator.start(now);
    oscillator.stop(now + 0.21);

    const noiseBuffer = context.createBuffer(1, Math.floor(context.sampleRate * 0.055), context.sampleRate);
    const noiseData = noiseBuffer.getChannelData(0);
    for (let index = 0; index < noiseData.length; index++) {
      noiseData[index] = (Math.random() * 2 - 1) * (1 - index / noiseData.length);
    }
    const noise = context.createBufferSource();
    const noiseGain = context.createGain();
    noise.buffer = noiseBuffer;
    noiseGain.gain.setValueAtTime(accent ? 0.12 : 0.06, now);
    noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);
    noise.connect(noiseGain);
    noiseGain.connect(effectsGain || context.destination);
    noise.start(now);
  }

  function playSealSound() {
    soundController.play('seal');
  }

  function playFinisherSound() {
    soundController.play('finisher');
    const duration = soundController.samples.finisher.duration;
    return Math.max(520, Number.isFinite(duration) && duration > 0 ? duration * 1000 + 80 : 850);
  }

  function playErrorSound() {
    playSynthDrumHit(true);
    playTone(155, 0.3, 'sawtooth', 0.055, 0.04);
    playTone(103, 0.34, 'triangle', 0.09, 0.12);
  }

  function setSoundButton() {
    document.querySelectorAll('#soundToggle, #soundToggleModal, #soundToggleMenu').forEach(button => {
      button.textContent = soundController.enabled ? '♫' : '♪̸';
      button.setAttribute('aria-pressed', String(soundController.enabled));
      button.setAttribute('aria-label', soundController.enabled ? 'Silenciar todos os sons' : 'Ativar todos os sons');
    });
    Object.entries(ui.soundChannels).forEach(([channel, controls]) => {
      const volume = soundController.volumes[channel];
      controls.input.value = volume;
      controls.output.value = `${Math.round(volume * 100)}%`;
      controls.input.setAttribute('aria-valuetext', `${Math.round(volume * 100)} por cento`);
    });
  }

  function schedulePendingTransition(callback, delay) {
    if (pendingTransitionTimeout !== null) window.clearTimeout(pendingTransitionTimeout);
    pendingTransitionCallback = callback;
    pendingTransitionDeadline = performance.now() + delay;
    if (soundManagerOpen) {
      pausedTransitionRemaining = delay;
      pendingTransitionTimeout = null;
      return;
    }
    pendingTransitionTimeout = window.setTimeout(() => {
      const transition = pendingTransitionCallback;
      pendingTransitionTimeout = null;
      pendingTransitionCallback = null;
      pendingTransitionDeadline = 0;
      if (!soundManagerOpen) transition?.();
      else {
        pendingTransitionCallback = transition;
        pausedTransitionRemaining = 0;
      }
    }, delay);
  }

  function openSoundManager() {
    if (soundManagerOpen) return;
    soundManagerOpen = true;
    previousSettingsFocus = document.activeElement;
    if (!screens.battle.classList.contains('hidden')) soundManagerOpenedAt = performance.now();
    document.querySelector('.adventure-app').classList.add('sound-manager-open');
    soundManagerInertScreen = Object.values(screens).find(screen => !screen.classList.contains('hidden')) || null;
    if (soundManagerInertScreen) soundManagerInertScreen.inert = true;
    ui.soundManager.classList.remove('hidden');

    if (timerInterval !== null) {
      pausedTimerRemaining = Math.max(0, deadline - performance.now());
      stopTimer();
    }
    if (pendingTransitionTimeout !== null) {
      pausedTransitionRemaining = Math.max(0, pendingTransitionDeadline - performance.now());
      window.clearTimeout(pendingTransitionTimeout);
      pendingTransitionTimeout = null;
    }
    ui.closeSoundManager.focus();
  }

  function closeSoundManager() {
    if (!soundManagerOpen) return;
    soundManagerOpen = false;
    if (soundManagerOpenedAt > 0) {
      stagePausedTimeMs += performance.now() - soundManagerOpenedAt;
      soundManagerOpenedAt = 0;
    }
    ui.soundManager.classList.add('hidden');
    document.querySelector('.adventure-app').classList.remove('sound-manager-open');
    if (soundManagerInertScreen) soundManagerInertScreen.inert = false;
    soundManagerInertScreen = null;

    if (pausedTimerRemaining !== null) {
      const remaining = pausedTimerRemaining;
      pausedTimerRemaining = null;
      if (remaining <= 0 && !locked) resolveMistake('O tempo acabou! O inimigo acertou o ataque.');
      else if (!locked) {
        deadline = performance.now() + remaining;
        updateTimer();
        if (!locked) timerInterval = window.setInterval(updateTimer, 100);
      }
    }
    if (pendingTransitionCallback) {
      const callback = pendingTransitionCallback;
      const delay = pausedTransitionRemaining ?? Math.max(0, pendingTransitionDeadline - performance.now());
      pausedTransitionRemaining = null;
      schedulePendingTransition(callback, delay);
    }
    if (previousSettingsFocus instanceof HTMLElement && previousSettingsFocus.isConnected) previousSettingsFocus.focus();
    previousSettingsFocus = null;
  }

  function playInterfaceSound() {
    soundController.playInterface();
  }

  function beginStage(stageId = stage.id) {
    stage = content.stages[stageId];
    if (!stage) return;
    const selectedEnemy = stage.enemyTypes[Math.floor(Math.random() * stage.enemyTypes.length)];
    currentEnemy = stage.enemies[selectedEnemy];
    stageStartedAt = performance.now();
    stagePausedTimeMs = 0;
    ensureAudio();
    lives = stage.initialLives;
    displayedLives = stage.initialLives;
    enemyHealth = stage.enemyHealth;
    stepIndex = 0;
    currentSequence = [];
    attackCount = 1;
    completedSequenceStreak = 0;
    bestComboThisRun = 0;
    locked = false;
    lastWrongAnswer = false;
    inputAnimating = false;
    showScreen('battle');
    ui.arena.classList.toggle('boss-fight', stage.isBoss);
    ui.enemySprite.src = currentEnemy.sprite;
    ui.enemySprite.alt = currentEnemy.name;
    ui.enemyActor.setAttribute('aria-label', currentEnemy.name);
    ui.enemyNameLabel.textContent = currentEnemy.name;
    ui.enemyActor.classList.toggle('boss', stage.isBoss);
    setEnemyPose('normal');
    document.getElementById('roundLabel').textContent = stage.isSecret ? 'DESAFIO SECRETO' : `FASE ${stage.number}`;
    ui.optionCards.setAttribute('aria-label', stage.cardMode === 'romaji'
      ? 'Opções de romaji'
      : 'Opções de kana');
    updateBattleHud();
    beginEnemyAttack();
  }

  function updateBattleHud() {
    const lifeWasLost = lives < displayedLives;
    ui.lifeDisplay.replaceChildren();
    Array.from({ length: stage.initialLives }, (_, index) => {
      const heart = document.createElement('span');
      heart.className = `life-heart${index < lives ? '' : ' empty'}${lifeWasLost && index === lives ? ' lost' : ''}`;
      heart.textContent = index < lives ? '♥' : '♡';
      ui.lifeDisplay.appendChild(heart);
    });
    displayedLives = lives;
    ui.lifeDisplay.setAttribute('aria-label', `${lives} de ${stage.initialLives} vidas`);
    ui.enemyHealthLabel.textContent = `${enemyHealth} / ${stage.enemyHealth}`;
    ui.enemyHealthBar.style.width = `${(enemyHealth / stage.enemyHealth) * 100}%`;
    ui.roundLabel.textContent = `ATAQUE ${attackCount}`;
    ui.comboLabel.textContent = `×${completedSequenceStreak}`;
    ui.comboLabel.setAttribute('aria-label', `Combo ${completedSequenceStreak}`);
    renderSequence();
  }

  function renderSequence() {
    const labels = currentSequence.map(kana => {
      const symbolData = stage.symbols.find(symbol => symbol.kana === kana);
      return stage.cardMode !== 'romaji' ? symbolData.romaji : kana;
    });
    layoutTargetSequence(labels.length);
    const needsRebuild = ui.targetSequence.children.length !== labels.length
      || labels.some((label, index) => ui.targetSequence.children[index]?.dataset.label !== label);
    if (needsRebuild) {
      ui.targetSequence.replaceChildren();
      labels.forEach((label, index) => {
        const symbol = document.createElement('span');
        symbol.className = 'target-kana';
        symbol.dataset.label = label;
        symbol.setAttribute('aria-label', `${index + 1}: ${label}`);
        symbol.style.setProperty('--launch-delay', `${index * 90}ms`);
        const order = document.createElement('span');
        order.className = 'sequence-order';
        order.textContent = index + 1;
        const glyph = document.createElement('span');
        glyph.className = 'sequence-glyph';
        glyph.textContent = label;
        const upperHalf = document.createElement('span');
        upperHalf.className = 'seal-half seal-half-upper';
        upperHalf.textContent = label;
        upperHalf.setAttribute('aria-hidden', 'true');
        const lowerHalf = document.createElement('span');
        lowerHalf.className = 'seal-half seal-half-lower';
        lowerHalf.textContent = label;
        lowerHalf.setAttribute('aria-hidden', 'true');
        symbol.append(order, glyph, upperHalf, lowerHalf);
        ui.targetSequence.appendChild(symbol);
      });
    }
    Array.from(ui.targetSequence.children).forEach((symbol, index) => {
      symbol.classList.toggle('done', index < stepIndex);
      symbol.classList.toggle('current', index === stepIndex);
    });
  }

  function layoutTargetSequence(sequenceLength) {
    if (sequenceLength <= 0) {
      ui.targetSequence.style.removeProperty('--seal-size');
      ui.targetSequence.style.removeProperty('--seal-font-size');
      ui.targetSequence.style.removeProperty('gap');
      ui.targetSequence.style.removeProperty('width');
      ui.targetSequence.style.removeProperty('left');
      return;
    }
    const arenaWidth = ui.arena.clientWidth;
    if (!arenaWidth) return;
    const compact = window.innerWidth < 900;
    const longBossSequence = stage.isBoss && sequenceLength > 5;
    const gap = Math.min(compact ? 9 : 12, Math.max(4, arenaWidth * (compact ? 0.01 : 0.008)));
    const maxWidth = arenaWidth * (longBossSequence ? (compact ? 0.64 : 0.42) : (compact ? 0.82 : 0.52));
    const preferredSealSize = arenaWidth * (compact ? 0.105 : 0.09);
    let sealSize = Math.min(preferredSealSize, (maxWidth - gap * 6) / 7);
    if (compact) {
      const playerWidth = ui.playerActor.getBoundingClientRect().width;
      const enemyWidth = ui.enemyActor.getBoundingClientRect().width;
      const sideMargin = Math.max(8, arenaWidth * 0.045);
      const safeWidth = Math.max(0, arenaWidth - playerWidth - enemyWidth - sideMargin * 2);
      const maxSequenceLength = Math.max(sequenceLength, ...(stage.sequenceLengthOptions || [sequenceLength]));
      const safeSealSize = (safeWidth - gap * (maxSequenceLength - 1)) / maxSequenceLength;
      sealSize = Math.min(sealSize, safeSealSize);
      const openLaneCenter = (playerWidth + arenaWidth - enemyWidth) / 2;
      ui.targetSequence.style.left = `${openLaneCenter}px`;
    } else {
      ui.targetSequence.style.removeProperty('left');
    }
    sealSize = compact ? Math.max(14, sealSize) : Math.max(longBossSequence ? 28 : 32, sealSize);
    ui.targetSequence.style.setProperty('--seal-size', `${sealSize}px`);
    ui.targetSequence.style.setProperty('--seal-font-size', `${sealSize * 0.55}px`);
    ui.targetSequence.style.gap = `${gap}px`;
    ui.targetSequence.style.width = `${sealSize * sequenceLength + gap * (sequenceLength - 1)}px`;
    ui.targetSequence.classList.toggle('long-boss-sequence', longBossSequence);
  }

  function beginEnemyAttack() {
    stopTimer();
    finisherSoundDurationMs = 0;
    inputAnimating = false;
    ui.arena.classList.remove('player-damage', 'enemy-impact');
    animateActor(ui.enemyActor, 'attack-windup');
    setEnemyPose('normal');
    ui.playerActor.classList.remove('damaged', 'counter-attack', 'blocking', 'cut');
    setPlayerPose('idle');
    stepIndex = 0;
    locked = false;
    const possibleLengths = stage.sequenceLengthOptions || [stage.symbols.length];
    const selectedLength = possibleLengths[Math.floor(Math.random() * possibleLengths.length)];
    currentSequence = Array.from({ length: selectedLength }, () => {
      return stage.symbols[Math.floor(Math.random() * stage.symbols.length)].kana;
    });
    const secondsPerSeal = Math.max(0.1, Number(stage.secondsPerSeal) || 1);
    // Nos chefes, combos mais altos apertam o prazo; o limite impede que vire impossível.
    const comboTimeFactor = stage.isBoss
      ? Math.max(0.6, 1 / (1 + completedSequenceStreak * 0.08))
      : 1;
    sequenceTimeLimit = currentSequence.length * secondsPerSeal * comboTimeFactor;
    ui.targetSequence.replaceChildren();
    ui.enemyAction.textContent = completedSequenceStreak >= 4
      ? `Combo x${completedSequenceStreak}! Próxima sequência causa 2 de dano.`
      : `${currentEnemy.name} prepara o ataque!`;
    ui.feedback.textContent = stage.cardMode === 'romaji'
      ? 'Toque nos romaji que correspondem aos kana, na ordem.'
      : 'Memorize o ataque em romaji e toque nos kana correspondentes.';
    ui.feedback.className = 'sr-only battle-feedback';
    updateBattleHud();
    showOptions();
    ui.timerLabel.textContent = `${sequenceTimeLimit.toFixed(1)}s`;
    ui.timerLabel.style.setProperty('--time-progress', '100');
    schedulePendingTransition(startTimer, reducedMotion ? 0 : 720);
  }

  function pickOptions() {
    const targetKana = currentSequence[stepIndex];
    const correct = stage.symbols.find(symbol => symbol.kana === targetKana);
    const distractors = stage.symbols.filter(symbol => symbol.kana !== targetKana);
    for (let index = distractors.length - 1; index > 0; index--) {
      const randomIndex = Math.floor(Math.random() * (index + 1));
      [distractors[index], distractors[randomIndex]] = [distractors[randomIndex], distractors[index]];
    }
    const options = [correct, ...distractors.slice(0, stage.correctChoiceCount - 1)];
    for (let index = options.length - 1; index > 0; index--) {
      const randomIndex = Math.floor(Math.random() * (index + 1));
      [options[index], options[randomIndex]] = [options[randomIndex], options[index]];
    }
    return options;
  }

  function showOptions() {
    ui.optionCards.replaceChildren();
    pickOptions().forEach((option, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'option-card';
      const label = getOptionLabel(option);
      const mainLabel = document.createElement('span');
      mainLabel.className = 'card-main';
      mainLabel.textContent = label;
      button.append(mainLabel);
      button.style.setProperty('--deal-delay', `${index * 75}ms`);
      button.setAttribute('aria-label', `${label}, opção de resposta`);
      button.addEventListener('click', () => handleChoice(option, button));
      ui.optionCards.appendChild(button);
    });
  }

  function getOptionLabel(option) {
    if (stage.cardMode === 'hiragana') return option.kana;
    if (stage.cardMode === 'katakana') return option.katakana;
    if (stage.cardMode === 'mixed') return Math.random() < 0.5 ? option.kana : option.katakana;
    return option.romaji;
  }

  function startTimer() {
    stopTimer();
    deadline = performance.now() + sequenceTimeLimit * 1000;
    ui.timerLabel.classList.remove('urgent');
    updateTimer();
    timerInterval = window.setInterval(updateTimer, 100);
  }

  function stopTimer() {
    if (timerInterval !== null) window.clearInterval(timerInterval);
    timerInterval = null;
  }

  function updateTimer() {
    if (timerInterval === null && deadline === 0) return;
    const remaining = Math.max(0, (deadline - performance.now()) / 1000);
    ui.timerLabel.textContent = `${remaining.toFixed(1)}s`;
    ui.timerLabel.style.setProperty('--time-progress', `${(remaining / sequenceTimeLimit) * 100}`);
    ui.timerLabel.classList.toggle('urgent', remaining <= 1.5);
    if (remaining <= 0 && !locked) resolveMistake('O tempo acabou! O inimigo acertou o ataque.');
  }

  function handleChoice(option, selectedCard) {
    if (locked || inputAnimating || soundManagerOpen || timerInterval === null) return;
    if (performance.now() >= deadline) {
      resolveMistake('O tempo acabou! O inimigo acertou o ataque.');
      return;
    }
    ensureAudio();
    const expectedKana = currentSequence[stepIndex];
    const expected = stage.symbols.find(symbol => symbol.kana === expectedKana);
    if (option.kana !== expected.kana) {
      selectedCard.classList.add('missed');
      resolveMistake(`Era ${expected.romaji}. O inimigo acertou o ataque.`);
      return;
    }

    selectedCard.classList.add('played');
    const isFinalHit = stepIndex === currentSequence.length - 1;
    inputAnimating = true;
    ui.targetSequence.children[stepIndex]?.classList.add(isFinalHit ? 'finisher' : 'cut');
    animateActor(ui.playerActor, isFinalHit ? 'blocking' : 'cut');
    if (!isFinalHit) {
      setPlayerPose(`hit${(stepIndex % 3) + 1}`);
    }
    if (isFinalHit) finisherSoundDurationMs = playFinisherSound();
    else playSealSound();
    stepIndex++;
    updateBattleHud();
    if (stepIndex >= currentSequence.length) {
      stopTimer();
      resolveCompletedSequence();
      return;
    }
    ui.feedback.textContent = 'Boa! Próximo kana.';
    ui.feedback.className = 'sr-only battle-feedback good';
    schedulePendingTransition(() => {
      if (locked) return;
      inputAnimating = false;
      showOptions();
    }, 280);
  }

  function resolveMistake(message) {
    if (locked) return;
    stopTimer();
    if (pendingTransitionTimeout !== null) {
      window.clearTimeout(pendingTransitionTimeout);
      pendingTransitionTimeout = null;
    }
    pendingTransitionCallback = null;
    pendingTransitionDeadline = 0;
    pausedTransitionRemaining = null;
    locked = true;
    inputAnimating = true;
    lastWrongAnswer = true;
    completedSequenceStreak = 0;
    lives = Math.max(0, lives - stage.damagePerMistake);
    playErrorSound();
    ui.enemyAction.textContent = 'Ataque recebido!';
    ui.feedback.textContent = message;
    ui.feedback.className = 'sr-only battle-feedback bad';
    ui.optionCards.querySelectorAll('button').forEach(button => { button.disabled = true; });
    animateActor(ui.enemyActor, 'attack-lunge');
    setEnemyPose('attack');
    animateActor(ui.playerActor, 'damaged');
    setPlayerPose('damaged');
    ui.arena.classList.remove('player-damage');
    void ui.arena.offsetWidth;
    ui.arena.classList.add('player-damage');
    updateBattleHud();

    if (lives <= 0) {
      schedulePendingTransition(() => finishStage(false), 520);
      return;
    }

    schedulePendingTransition(() => {
      if (lives <= 0) {
        finishStage(false);
      } else {
        attackCount++;
        beginEnemyAttack();
      }
    }, 850);
  }

  function resolveCompletedSequence() {
    locked = true;
    inputAnimating = false;
    completedSequenceStreak++;
    bestComboThisRun = Math.max(bestComboThisRun, completedSequenceStreak);
    const damage = completedSequenceStreak >= 5 ? 2 : stage.damagePerCompletedSequence;
    enemyHealth = Math.max(0, enemyHealth - damage);
    setEnemyPose(enemyHealth <= 0 ? 'defeated' : 'damage');
    ui.enemyAction.textContent = damage === 2 ? 'Combo! Dano dobrado!' : 'Selo rebatido!';
    ui.feedback.textContent = `Última batida! ${currentEnemy.name} recebeu ${damage} de dano.`;
    ui.feedback.className = 'sr-only battle-feedback good';
    animateActor(ui.enemyActor, 'recoil');
    setPlayerPose('finisher');
    animateActor(ui.playerActor, 'counter-attack');
    ui.arena.classList.remove('enemy-impact');
    void ui.arena.offsetWidth;
    ui.arena.classList.add('enemy-impact');
    updateBattleHud();

    if (enemyHealth <= 0) {
      const actionDuration = Math.max(
        reducedMotion ? 0 : 480,
        soundController.enabled ? finisherSoundDurationMs : 0
      );
      schedulePendingTransition(() => finishStage(true), actionDuration);
      return;
    }
    schedulePendingTransition(() => {
      attackCount++;
      beginEnemyAttack();
    }, 850);
  }

  function finishStage(victory) {
    stopTimer();
    locked = true;
    if (!victory) setPlayerPose('defeated');
    const perfectRun = victory && !lastWrongAnswer;
    const earnedStar = perfectRun && !progress.perfectStages.includes(stage.id);
    const elapsedMs = Math.max(0, performance.now() - stageStartedAt - stagePausedTimeMs);
    let nextStage = null;
    const records = progress.records || (progress.records = {});
    const previousRecord = records[stage.id] || null;
    let newAttackRecord = false;
    let newTimeRecord = false;
    if (victory) {
      [ui.resultIcon, ui.resultEyebrow, ui.resultMessage, ui.resultAttacks.closest('.run-stats'), ui.resultRecord].forEach(element => element.classList.remove('hidden'));
      if (!progress.completedStages.includes(stage.id)) progress.completedStages.push(stage.id);
      if (perfectRun && !progress.perfectStages.includes(stage.id)) {
        progress.perfectStages.push(stage.id);
        progress.stars++;
      }
      newAttackRecord = !previousRecord || attackCount < previousRecord.attacks;
      newTimeRecord = !previousRecord || elapsedMs < previousRecord.durationMs;
      records[stage.id] = {
        attacks: newAttackRecord ? attackCount : previousRecord.attacks,
        durationMs: newTimeRecord ? elapsedMs : previousRecord.durationMs,
        bestCombo: Math.max(bestComboThisRun, previousRecord?.bestCombo || 0)
      };
      saveProgress();
      nextStage = getNextStage();
      ui.resultIcon.textContent = perfectRun ? '★' : '⚔';
      ui.resultIcon.classList.remove('defeat');
      ui.resultEyebrow.textContent = perfectRun ? 'VITÓRIA PERFEITA' : 'FASE CONCLUÍDA';
      ui.resultTitle.textContent = perfectRun ? 'Perfeito!' : 'Você venceu!';
      ui.resultMessage.textContent = !perfectRun
        ? `${currentEnemy.name} foi derrotado.`
        : '';
      ui.resultMessage.classList.toggle('hidden', perfectRun);
      ui.earnedStar.classList.add('hidden');
    } else {
      [ui.resultIcon, ui.resultEyebrow, ui.resultMessage, ui.resultAttacks.closest('.run-stats'), ui.resultRecord].forEach(element => element.classList.add('hidden'));
      ui.resultTitle.textContent = 'Derrota';
      ui.earnedStar.classList.add('hidden');
    }
    ui.resultAttacks.textContent = String(attackCount);
    ui.resultDuration.textContent = formatPhaseTime(elapsedMs);
    ui.resultRecord.textContent = victory && (newAttackRecord || newTimeRecord)
      ? `Novo recorde${newAttackRecord && newTimeRecord ? ' de ataques e tempo' : newAttackRecord ? ' de ataques' : ' de tempo'}!`
      : previousRecord
        ? `Recorde: ${previousRecord.attacks} ataques · ${formatPhaseTime(previousRecord.durationMs)}`
        : 'Seu recorde será registrado ao vencer a fase.';
    ui.nextStageButton.dataset.stageId = nextStage?.stageId || '';
    ui.nextStageButton.classList.toggle('hidden', !victory || !nextStage);
    document.getElementById('resultToMap').classList.remove('hidden');
    ui.nextStageButton.classList.toggle('primary-button', Boolean(nextStage));
    ui.retryStage.classList.toggle('primary-button', !nextStage);
    ui.retryStage.classList.toggle('secondary-button', Boolean(nextStage));
    ui.modal.classList.remove('hidden');
    (nextStage ? ui.nextStageButton : ui.retryStage).focus();
  }

  function getNextStage() {
    const stageIndex = hiraganaIsland.stages.findIndex(mapStage => mapStage.stageId === stage.id);
    const nextStage = hiraganaIsland.stages[stageIndex + 1];
    if (!nextStage) return null;
    if (nextStage.type === 'secret' && progress.stars < regularStageIds.length) return null;
    return nextStage;
  }

  function formatPhaseTime(durationMs) {
    const totalSeconds = Math.floor(durationMs / 1000);
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  }

  function resetStageForRetry() {
    ui.modal.classList.add('hidden');
    beginStage();
  }

  document.getElementById('hiraganaIsland').addEventListener('click', showStageMap);
  document.getElementById('backToIslands').addEventListener('click', showIslands);
  document.getElementById('openWardrobe').addEventListener('click', openWardrobe);
  document.getElementById('closeWardrobe').addEventListener('click', () => closeWardrobe());
  ui.wardrobe.addEventListener('pointerdown', event => {
    if (event.target === ui.wardrobe) closeWardrobe();
  });
  document.getElementById('startStageCombat').addEventListener('click', () => {
    const stageId = selectedStageId;
    closeStageDetails();
    beginStage(stageId);
  });
  document.getElementById('closeStageDetails').addEventListener('click', closeStageDetails);
  ui.stageDetailsModal.addEventListener('click', event => {
    if (event.target === ui.stageDetailsModal) closeStageDetails();
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !ui.wardrobe.classList.contains('hidden')) {
      closeWardrobe();
      return;
    }
    if (event.key === 'Escape' && !ui.stageDetailsModal.classList.contains('hidden')) closeStageDetails();
  });
  document.getElementById('quitBattle').addEventListener('click', showStageMap);
  document.getElementById('retryStage').addEventListener('click', resetStageForRetry);
  ui.nextStageButton.addEventListener('click', () => {
    const nextStageId = ui.nextStageButton.dataset.stageId;
    if (!nextStageId) return;
    beginStage(nextStageId);
  });
  document.getElementById('resultToMap').addEventListener('click', showStageMap);
  function toggleAllSound() {
    const enabled = !soundController.enabled;
    soundController.setEnabled(enabled);
    if (enabled) ensureAudio();
    setSoundButton();
  }
  document.querySelectorAll('#soundToggle, #soundToggleModal, #soundToggleMenu').forEach(button => {
    button.addEventListener('click', toggleAllSound);
  });
  document.querySelectorAll('#openSoundManager, #openSoundManagerMenu').forEach(button => {
    button.addEventListener('click', () => {
      playInterfaceSound();
      openSoundManager();
    });
  });
  ui.closeSoundManager.addEventListener('click', () => {
    playInterfaceSound();
    closeSoundManager();
  });
  ui.soundManager.addEventListener('pointerdown', event => {
    if (event.target === ui.soundManager) closeSoundManager();
  });
  ui.soundManager.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      event.preventDefault();
      closeSoundManager();
      return;
    }
    if (event.key !== 'Tab') return;
    const controls = Array.from(ui.soundManager.querySelectorAll('button, input')).filter(element => !element.disabled);
    const first = controls[0];
    const last = controls[controls.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });
  Object.entries(ui.soundChannels).forEach(([channel, controls]) => {
    controls.input.addEventListener('input', () => {
      soundController.setVolume(channel, controls.input.value);
      setSoundButton();
    });
  });
  document.addEventListener('click', event => {
    if (!soundController.enabled) return;
    const control = event.target.closest('button, a[href], [role="button"]');
    if (!control || control.matches('.option-card, .sound-manager button, #openSoundManager, #openSoundManagerMenu')) return;
    playInterfaceSound();
  });

  window.addEventListener('resize', () => {
    if (!screens.battle.classList.contains('hidden')) layoutTargetSequence(currentSequence.length);
  });

  const unlockMenuAudio = () => { if (soundController.enabled) ensureAudio(); };
  document.addEventListener('pointerdown', unlockMenuAudio, { once: true, capture: true });
  document.addEventListener('keydown', unlockMenuAudio, { once: true, capture: true });

  setSoundButton();
  updateProgressDisplay();
  preloadAdventureSprites().catch(() => {
    spriteAssetsReady = true;
    ui.playerHeroes.forEach(character => {
      const source = heroPoseAssets[character.dataset.hero]?.idle;
      if (source) failedSpriteAssets.add(source);
    });
    ui.stageNote.textContent = 'Alguns sprites não carregaram. Conclua sem perder vida para ganhar a estrela. As 12 estrelas liberam o desafio secreto.';
    ui.stageNote.classList.add('warning');
    updateProgressDisplay();
  });
})();
