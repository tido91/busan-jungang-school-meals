'use strict';
(() => {
  const flying = new Map();
  const particles = [];
  let frame = 0, previousTime = 0, score = 0, scoreBoard = null;
  let misses = 0, gameOver = false, gameOverPanel = null;
  window.isRiceGameActive = false;

  function setGameActive(active) {
    window.isRiceGameActive = active;
    document.body.classList.toggle('rice-game-active', active);
    // Inert also removes the meal controls and links from keyboard navigation.
    for (const section of document.querySelectorAll('main, footer')) section.inert = active;
    for (const [original, icon] of flying) {
      icon.button.inert = active && !original.textContent.includes('🍚');
    }
    if (active) document.getElementById('logo-refresh').title = '게임 종료 및 새로고침';
    else document.getElementById('logo-refresh').title = '새로고침';
  }

  document.addEventListener('click', event => {
    if (!window.isRiceGameActive) return;
    if (event.target.closest('#logo-refresh')) return;
    if (!gameOver && event.target.closest('.flying-rice')) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (!gameOver) {
      misses = Math.min(10, misses + 1);
      renderScoreBoard();
      if (misses === 10) endGame();
    }
  }, true);

  function renderScoreBoard() {
    if (!scoreBoard) {
      scoreBoard = document.createElement('output');
      scoreBoard.className = 'icon-score';
      scoreBoard.setAttribute('role', 'status');
      scoreBoard.setAttribute('aria-live', 'polite');
      document.body.append(scoreBoard);
    }
    scoreBoard.textContent = `🍚 밥 잡기 · ${score}점`;
    const hearts = document.createElement('span');
    hearts.className = 'game-hearts';
    hearts.setAttribute('role', 'img');
    hearts.setAttribute('aria-label', `남은 하트 ${(10-misses)/2}개 / 5개`);
    for (let i=0; i<5; i++) {
      const heart = document.createElement('span');
      heart.className = 'game-heart';
      heart.setAttribute('aria-hidden', 'true');
      heart.textContent = '♥';
      const fill = document.createElement('span');
      fill.textContent = '♥';
      const remaining = Math.max(0, Math.min(2, 10-misses-i*2));
      fill.style.clipPath = `inset(0 ${100-remaining*50}% 0 0)`;
      heart.append(fill);
      hearts.append(heart);
    }
    scoreBoard.append(hearts);
    const rule = document.createElement('span');
    rule.className = 'game-rule';
    rule.textContent = '밥을 놓치면 하트 반 개 감소 · 10번 클릭 미스 시 게임오버';
    scoreBoard.append(rule);
    const hint = document.createElement('span');
    hint.className = 'game-stop-hint';
    hint.textContent = '게임을 멈추려면 위쪽 주황색 새로고침 아이콘을 클릭하세요.';
    scoreBoard.append(hint);
  }

  function addRicePoint(original, x, y) {
    if (gameOver || !original.textContent.includes('🍚')) return;
    setGameActive(true);
    score++;
    renderScoreBoard();
    riceClickBurst(x, y);
  }

  function endGame() {
    gameOver = true;
    cancelAnimationFrame(frame);
    frame = 0;
    previousTime = 0;
    for (const particle of particles) particle.node.remove();
    particles.length = 0;
    for (const icon of flying.values()) icon.button.inert = true;
    gameOverPanel = document.createElement('div');
    gameOverPanel.className = 'game-over-overlay';
    const dialog = document.createElement('section');
    dialog.className = 'game-over-dialog';
    dialog.setAttribute('role', 'dialog');
    dialog.setAttribute('aria-labelledby', 'game-over-title');
    dialog.tabIndex = -1;
    const heading = document.createElement('h2');
    heading.id = 'game-over-title';
    heading.textContent = '게임오버';
    const result = document.createElement('p');
    result.textContent = `하트를 모두 사용했어요. 최종 점수: ${score}점`;
    const hint = document.createElement('p');
    hint.textContent = '위쪽 주황색 새로고침 아이콘을 누르면 게임오버 창이 사라지고 다시 시작할 수 있어요.';
    dialog.append(heading, result, hint);
    gameOverPanel.append(dialog);
    document.body.append(gameOverPanel);
    dialog.focus({preventScroll:true});
  }

  window.resetIconScore = () => {
    score = 0;
    misses = 0;
    gameOver = false;
    gameOverPanel?.remove();
    gameOverPanel = null;
    scoreBoard?.remove();
    scoreBoard = null;
  };

  function riceClickBurst(x, y) {
    // A full ring of blue and violet stars distinguishes a catch from a wall hit.
    for (let i = 0; i < 16 && particles.length < 280; i++) {
      const node = document.createElement('span');
      node.className = 'wall-particle rice-click-particle';
      node.setAttribute('aria-hidden', 'true');
      node.style.background = ['#5d96ed', '#ab7bea', '#64cfc8', '#e28cc5'][i % 4];
      node.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      const angle = i / 16 * Math.PI * 2;
      const speed = 85 + Math.random() * 95;
      particles.push({node, x, y, vx:Math.cos(angle)*speed,
        vy:Math.sin(angle)*speed, life:0.6+Math.random()*0.25, age:0});
      document.body.append(node);
    }
  }

  function burst(x, y, normalX, normalY) {
    // Limit transient elements even when many icons hit the walls together.
    for (let i = 0; i < 12 && particles.length < 240; i++) {
      const node = document.createElement('span');
      node.className = 'wall-particle';
      node.setAttribute('aria-hidden', 'true');
      node.style.background = ['#e77543', '#f3bb68', '#90a97d', '#f0d6a2'][i % 4];
      node.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      const inward = 55 + Math.random() * 150;
      const tangent = (Math.random() - 0.5) * 260;
      particles.push({node, x, y, vx:normalX*inward-normalY*tangent,
        vy:normalY*inward+normalX*tangent, life:0.45+Math.random()*0.3, age:0});
      document.body.append(node);
    }
  }

  function changeDirection(icon) {
    const angle = Math.random() * Math.PI * 2;
    // Keep both axes moving, including near horizontal or vertical random angles.
    icon.vx = (Math.cos(angle) < 0 ? -1 : 1) * (100 + Math.abs(Math.cos(angle)) * 120);
    icon.vy = (Math.sin(angle) < 0 ? -1 : 1) * (100 + Math.abs(Math.sin(angle)) * 120);
    icon.spin = (Math.random() < 0.5 ? -1 : 1) * (90 + Math.random() * 90);
  }

  function tick(time) {
    if (gameOver) return;
    const seconds = previousTime ? Math.min((time - previousTime) / 1000, 0.04) : 0;
    previousTime = time;
    for (const [original, icon] of flying) {
      if (!original.isConnected) {
        icon.button.remove();
        flying.delete(original);
        continue;
      }
      icon.size = Math.min(icon.baseSize, document.documentElement.clientWidth, window.innerHeight);
      icon.button.style.width = icon.button.style.height = icon.size + 'px';
      icon.button.style.fontSize = Math.min(icon.fontSize, icon.size * 0.7) + 'px';
      const maxX = Math.max(0, document.documentElement.clientWidth - icon.size);
      const maxY = Math.max(0, window.innerHeight - icon.size);
      icon.x += icon.vx * seconds;
      icon.y += icon.vy * seconds;
      icon.rotation = (icon.rotation + icon.spin * seconds) % 360;
      icon.pulseAge = Math.min(0.32, icon.pulseAge + seconds);
      const scale = 1 + 0.35 * Math.sin(Math.PI * icon.pulseAge / 0.32);
      icon.emoji.style.transform = `rotate(${icon.rotation}deg) scale(${scale})`;
      if (icon.x <= 0 && icon.vx < 0) { icon.x = 0; icon.vx = Math.abs(icon.vx); burst(2, Math.max(0,Math.min(window.innerHeight,icon.y+icon.size/2)), 1, 0); }
      if (icon.x >= maxX && icon.vx > 0) { icon.x = maxX; icon.vx = -Math.abs(icon.vx); burst(document.documentElement.clientWidth-6, Math.max(0,Math.min(window.innerHeight,icon.y+icon.size/2)), -1, 0); }
      if (icon.y <= 0 && icon.vy < 0) { icon.y = 0; icon.vy = Math.abs(icon.vy); burst(icon.x+icon.size/2, 2, 0, 1); }
      if (icon.y >= maxY && icon.vy > 0) { icon.y = maxY; icon.vy = -Math.abs(icon.vy); burst(icon.x+icon.size/2, window.innerHeight-6, 0, -1); }
      icon.x = Math.max(0, Math.min(maxX, icon.x));
      icon.y = Math.max(0, Math.min(maxY, icon.y));
      icon.button.style.transform = `translate3d(${icon.x}px, ${icon.y}px, 0)`;
    }
    for (let i = particles.length - 1; i >= 0; i--) {
      const particle = particles[i];
      particle.age += seconds;
      if (particle.age >= particle.life) {
        particle.node.remove();
        particles.splice(i, 1);
        continue;
      }
      particle.x += particle.vx * seconds;
      particle.y += particle.vy * seconds;
      particle.vy += 120 * seconds;
      particle.node.style.opacity = String(1 - particle.age / particle.life);
      particle.node.style.transform = `translate3d(${particle.x}px, ${particle.y}px, 0) scale(${1-particle.age/particle.life})`;
    }
    if (flying.size || particles.length) frame = requestAnimationFrame(tick);
    else { frame = 0; previousTime = 0; }
  }

  window.resetFoodIcons = () => {
    setGameActive(false);
    cancelAnimationFrame(frame);
    frame = 0;
    previousTime = 0;
    for (const [original, icon] of flying) {
      original.classList.remove('food-away');
      icon.button.remove();
    }
    flying.clear();
    for (const particle of particles) particle.node.remove();
    particles.length = 0;
  };

  document.addEventListener('click', event => {
    const original = event.target.closest('.food-toy');
    if (!original || flying.has(original)) return;
    const rect = original.querySelector('span').getBoundingClientRect();
    addRicePoint(original, rect.left+rect.width/2, rect.top+rect.height/2);
    const fontSize = Math.min(40, parseFloat(getComputedStyle(original).fontSize) * 0.85);
    // Leave room inside the transparent box for the emoji's rotating corners.
    const size = Math.min(fontSize * 1.6,
      document.documentElement.clientWidth, window.innerHeight);
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'flying-icon';
    const isRice = original.textContent.includes('🍚');
    if (isRice) button.classList.add('flying-rice');
    button.setAttribute('aria-label', isRice ? '밥 잡기: 점수 올리고 방향 바꾸기' : '아이콘 방향 바꾸기');
    button.title = isRice ? '밥을 클릭하면 +1점! 새로고침하면 초기화돼요.' : '클릭하면 방향이 바뀌어요. 새로고침하면 제자리로!';
    const emoji = document.createElement('span');
    emoji.textContent = original.textContent;
    button.append(emoji);
    Object.assign(button.style, { width: size+'px', height: size+'px', fontSize: fontSize+'px' });
    const icon = { button, emoji, rotation:0, pulseAge:isRice ? 0 : 0.32, size, baseSize:size, fontSize, x: rect.left + (rect.width-size)/2, y: rect.top + (rect.height-size)/2 };
    changeDirection(icon);
    button.addEventListener('click', () => {
      addRicePoint(original, icon.x+icon.size/2, icon.y+icon.size/2);
      if (isRice) icon.pulseAge = 0;
      changeDirection(icon);
    });
    original.classList.add('food-away');
    flying.set(original, icon);
    // Position before inserting to avoid a flash in the corner.
    icon.x = Math.max(0, Math.min(icon.x, document.documentElement.clientWidth-size));
    icon.y = Math.max(0, Math.min(icon.y, window.innerHeight-size));
    button.style.transform = `translate3d(${icon.x}px, ${icon.y}px, 0)`;
    document.body.append(button);
    if (isRice || document.activeElement === original) button.focus({preventScroll:true});
    if (!frame) frame = requestAnimationFrame(tick);
  });
})();
