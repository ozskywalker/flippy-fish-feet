import { useState, useEffect, useRef, useCallback } from "react";

const CANVAS_W = 400;
const CANVAS_H = 600;
const FISH_X = 80;
const FISH_W = 40;
const FISH_H = 28;
const PIPE_W = 60;
const GAP = 155;
const PIPE_SPEED = 2.2;
const GRAVITY = 0.38;
const FLAP_FORCE = -6.5;
const BUBBLE_COUNT = 15;
const FLIP_INTERVAL = 480;
const FLIP_WARN = 120;
const JETPACK_CHANCE = 0.3;
const LOBSTER_DURATION = 150;
const FEET_BOOST_DURATION = 600;

export default function FlappyFish() {
  const canvasRef = useRef(null);
  const gameRef = useRef(null);
  const animRef = useRef(null);
  const [screen, setScreen] = useState("menu");
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(0);
  const [currentFlipped, setCurrentFlipped] = useState(false);

  const initGame = useCallback(() => {
    const bubbles = Array.from({ length: BUBBLE_COUNT }, () => ({
      x: Math.random() * CANVAS_W,
      y: Math.random() * CANVAS_H,
      r: 2 + Math.random() * 4,
      speed: 0.3 + Math.random() * 0.7,
      wobble: Math.random() * Math.PI * 2,
    }));

    gameRef.current = {
      fishY: CANVAS_H / 2,
      fishVel: 0,
      fishAngle: 0,
      pipes: [],
      pipeTimer: 0,
      score: 0,
      frame: 0,
      flipped: false,
      flipTimer: 0,
      flipWarning: false,
      tailPhase: 0,
      bubbles,
      particles: [],
      shakeTimer: 0,
      alive: true,
      jetpacks: [],
      lobsterActive: false,
      lobsterTimer: 0,
      lobsterAlpha: 0,
      lobsterTextIndex: 0,
      lobsterTextTimer: 0,
      hasFeet: false,
      feetTimer: 0,
      feetKickPhase: 0,
      totalFeetCollected: 0,
      hasJetpackVisual: false,
      jetpackFlamePhase: 0,
    };
  }, []);

  const flap = useCallback(() => {
    if (screen === "menu") {
      initGame();
      setScreen("play");
      setScore(0);
      setCurrentFlipped(false);
      return;
    }
    if (screen === "over") {
      initGame();
      setScreen("play");
      setScore(0);
      setCurrentFlipped(false);
      return;
    }
    if (!gameRef.current || !gameRef.current.alive) return;
    const g = gameRef.current;
    if (g.lobsterActive) return;

    const flapMult = g.hasFeet ? 1.25 : 1;
    g.fishVel = g.flipped ? -FLAP_FORCE * flapMult : FLAP_FORCE * flapMult;

    for (let i = 0; i < 3; i++) {
      g.particles.push({
        x: FISH_X - 5,
        y: g.fishY + (Math.random() - 0.5) * 10,
        vx: -1 - Math.random(),
        vy: (Math.random() - 0.5) * 2,
        life: 30 + Math.random() * 20,
        maxLife: 50,
        r: 2 + Math.random() * 3,
        color: g.hasFeet ? "feet" : "normal",
      });
    }
  }, [screen, initGame]);

  useEffect(() => {
    const handleKey = (e) => {
      if (e.code === "Space" || e.code === "ArrowUp") {
        e.preventDefault();
        flap();
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [flap]);

  useEffect(() => {
    if (screen !== "play") {
      if (animRef.current) cancelAnimationFrame(animRef.current);
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");

    const lobsterLines = [
      "...",
      "A LOBSTER APPROACHES",
      '"Hey kid..."',
      '"You look like you',
      ' could use some FEET."',
      "*snip snip*",
      "FEET GRANTED",
    ];

    const loop = () => {
      const g = gameRef.current;
      if (!g) return;

      // === LOBSTER CUTSCENE ===
      if (g.lobsterActive) {
        g.lobsterTimer++;
        g.lobsterAlpha = Math.min(1, g.lobsterTimer / 20);

        g.lobsterTextTimer++;
        if (g.lobsterTextTimer > 22 && g.lobsterTextIndex < lobsterLines.length - 1) {
          g.lobsterTextIndex++;
          g.lobsterTextTimer = 0;
        }

        if (g.lobsterTimer >= LOBSTER_DURATION) {
          g.lobsterActive = false;
          g.hasFeet = true;
          g.feetTimer = FEET_BOOST_DURATION;
          g.hasJetpackVisual = false;
          g.totalFeetCollected++;
          g.shakeTimer = 20;
          for (let i = 0; i < 20; i++) {
            g.particles.push({
              x: FISH_X + (Math.random() - 0.5) * 60,
              y: g.fishY + (Math.random() - 0.5) * 60,
              vx: (Math.random() - 0.5) * 6,
              vy: (Math.random() - 0.5) * 6,
              life: 60,
              maxLife: 60,
              r: 3 + Math.random() * 5,
              color: "feet",
            });
          }
        }

        drawBackground(ctx, g);
        drawBubbles(ctx, g);
        drawPipes(ctx, g);
        drawFish(ctx, g);

        // Overlay
        ctx.save();
        ctx.fillStyle = `rgba(0, 0, 0, ${g.lobsterAlpha * 0.65})`;
        ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

        const lobY = CANVAS_H / 2 - 30;
        const lobScale = Math.min(1, g.lobsterTimer / 30);
        const lobWobble = Math.sin(g.lobsterTimer * 0.08) * 3;
        ctx.save();
        ctx.translate(CANVAS_W / 2, lobY + lobWobble);
        ctx.scale(lobScale, lobScale);

        // Draw pixel lobster
        drawLobsterSprite(ctx, 0, 0, 3);
        ctx.restore();

        ctx.textAlign = "center";
        for (let i = 0; i <= g.lobsterTextIndex; i++) {
          const line = lobsterLines[i];
          const ly = lobY + 70 + i * 28;
          const lineAlpha = i === g.lobsterTextIndex ? Math.min(1, g.lobsterTextTimer / 8) : 1;
          ctx.globalAlpha = lineAlpha * g.lobsterAlpha;

          if (i === lobsterLines.length - 1) {
            ctx.fillStyle = "#ffdd44";
            ctx.font = "bold 20px monospace";
            const pulse = Math.sin(g.lobsterTimer * 0.15) * 3;
            ctx.fillText(line, CANVAS_W / 2, ly + pulse);
          } else if (line.startsWith('"')) {
            ctx.fillStyle = "#ff9966";
            ctx.font = "italic 16px monospace";
            ctx.fillText(line, CANVAS_W / 2, ly);
          } else if (line === "*snip snip*") {
            ctx.fillStyle = "#ff4444";
            ctx.font = "bold 18px monospace";
            const snipShake = (Math.random() - 0.5) * 4;
            ctx.fillText(line, CANVAS_W / 2 + snipShake, ly);
          } else {
            ctx.fillStyle = "rgba(200,220,255,0.9)";
            ctx.font = "16px monospace";
            ctx.fillText(line, CANVAS_W / 2, ly);
          }
        }
        ctx.restore();

        animRef.current = requestAnimationFrame(loop);
        return;
      }

      // === MAIN GAME UPDATE ===
      if (g.alive) {
        g.frame++;
        g.tailPhase += 0.15;
        g.feetKickPhase += 0.2;
        g.jetpackFlamePhase += 0.3;

        if (g.hasFeet) {
          g.feetTimer--;
          if (g.feetTimer <= 0) {
            g.hasFeet = false;
          }
        }

        g.flipTimer++;
        if (g.flipTimer >= FLIP_INTERVAL) {
          g.flipped = !g.flipped;
          g.flipTimer = 0;
          g.flipWarning = false;
          g.shakeTimer = 15;
          setCurrentFlipped(g.flipped);
          for (let i = 0; i < 8; i++) {
            g.particles.push({
              x: Math.random() * CANVAS_W,
              y: Math.random() * CANVAS_H,
              vx: (Math.random() - 0.5) * 4,
              vy: (Math.random() - 0.5) * 4,
              life: 40,
              maxLife: 40,
              r: 3 + Math.random() * 4,
              color: "normal",
            });
          }
        }
        g.flipWarning = g.flipTimer >= FLIP_INTERVAL - FLIP_WARN;

        const gravMult = g.hasFeet ? 0.8 : 1;
        const grav = (g.flipped ? -GRAVITY : GRAVITY) * gravMult;
        g.fishVel += grav;
        g.fishY += g.fishVel;
        g.fishAngle = Math.max(-0.5, Math.min(0.5, g.fishVel * 0.06)) * (g.flipped ? -1 : 1);

        g.pipeTimer++;
        if (g.pipeTimer > 110) {
          g.pipeTimer = 0;
          const minY = 80;
          const maxY = CANVAS_H - GAP - 80;
          const gapY = minY + Math.random() * (maxY - minY);
          g.pipes.push({ x: CANVAS_W + 10, gapY, scored: false });

          if (Math.random() < JETPACK_CHANCE && !g.hasJetpackVisual && !g.hasFeet) {
            g.jetpacks.push({
              x: CANVAS_W + 10 + PIPE_W / 2 - 12,
              y: gapY + GAP / 2 - 12,
              w: 24,
              h: 24,
              bobPhase: Math.random() * Math.PI * 2,
              collected: false,
            });
          }
        }

        for (const p of g.pipes) {
          p.x -= PIPE_SPEED;
          if (!p.scored && p.x + PIPE_W < FISH_X) {
            p.scored = true;
            g.score++;
            setScore(g.score);
          }
        }
        g.pipes = g.pipes.filter((p) => p.x > -PIPE_W - 10);

        for (const jp of g.jetpacks) {
          jp.x -= PIPE_SPEED;
          jp.bobPhase += 0.06;
          if (!jp.collected) {
            const jpCX = jp.x + jp.w / 2;
            const jpCY = jp.y + jp.h / 2 + Math.sin(jp.bobPhase) * 6;
            const dx = FISH_X - jpCX;
            const dy = g.fishY - jpCY;
            if (Math.sqrt(dx * dx + dy * dy) < 28) {
              jp.collected = true;
              g.hasJetpackVisual = true;
              g.lobsterActive = true;
              g.lobsterTimer = 0;
              g.lobsterAlpha = 0;
              g.lobsterTextIndex = 0;
              g.lobsterTextTimer = 0;
              g.fishVel = 0;
            }
          }
        }
        g.jetpacks = g.jetpacks.filter((jp) => jp.x > -30 && !jp.collected);

        const fishTop = g.fishY - FISH_H / 2;
        const fishBot = g.fishY + FISH_H / 2 + (g.hasFeet ? 16 : 0);
        if (fishTop < 0 || fishBot > CANVAS_H) {
          g.alive = false;
        }
        for (const p of g.pipes) {
          if (FISH_X + FISH_W / 2 > p.x && FISH_X - FISH_W / 2 < p.x + PIPE_W) {
            if (g.fishY - FISH_H / 2 < p.gapY || g.fishY + FISH_H / 2 > p.gapY + GAP) {
              g.alive = false;
            }
          }
        }

        g.particles = g.particles
          .map((p) => ({ ...p, x: p.x + p.vx, y: p.y + p.vy, life: p.life - 1 }))
          .filter((p) => p.life > 0);

        for (const b of g.bubbles) {
          b.y -= b.speed;
          b.wobble += 0.02;
          b.x += Math.sin(b.wobble) * 0.3;
          if (b.y < -10) {
            b.y = CANVAS_H + 10;
            b.x = Math.random() * CANVAS_W;
          }
        }

        if (g.shakeTimer > 0) g.shakeTimer--;
      } else {
        setBest((prev) => Math.max(prev, g.score));
        setScreen("over");
        return;
      }

      // === DRAW ===
      ctx.save();
      if (g.shakeTimer > 0) {
        ctx.translate(
          (Math.random() - 0.5) * g.shakeTimer * 0.8,
          (Math.random() - 0.5) * g.shakeTimer * 0.8
        );
      }

      drawBackground(ctx, g);
      drawBubbles(ctx, g);
      drawSeaweed(ctx, g);
      drawPipes(ctx, g);
      drawJetpacks(ctx, g);
      drawParticles(ctx, g);
      drawFish(ctx, g);
      drawHUD(ctx, g);

      ctx.restore();

      animRef.current = requestAnimationFrame(loop);
    };

    animRef.current = requestAnimationFrame(loop);
    return () => {
      if (animRef.current) cancelAnimationFrame(animRef.current);
    };
  }, [screen]);

  // Menu / Game Over
  useEffect(() => {
    if (screen !== "menu" && screen !== "over") return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");

    const bgGrad = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
    bgGrad.addColorStop(0, "#0a3d5c");
    bgGrad.addColorStop(0.5, "#0d5f8a");
    bgGrad.addColorStop(1, "#0a2a4a");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    ctx.save();
    ctx.globalAlpha = 0.04;
    for (let i = 0; i < 5; i++) {
      const rx = 60 + i * 80;
      ctx.beginPath();
      ctx.moveTo(rx, 0);
      ctx.lineTo(rx + 50, CANVAS_H);
      ctx.lineTo(rx - 30, CANVAS_H);
      ctx.closePath();
      ctx.fillStyle = "#88ccff";
      ctx.fill();
    }
    ctx.restore();

    ctx.save();
    ctx.textAlign = "center";

    if (screen === "menu") {
      ctx.fillStyle = "#ffcc33";
      ctx.font = "bold 48px 'Courier New', monospace";
      ctx.shadowColor = "rgba(255,150,0,0.5)";
      ctx.shadowBlur = 20;
      ctx.fillText("FLIPPY", CANVAS_W / 2, 140);
      ctx.fillText("FISH", CANVAS_W / 2, 195);
      ctx.shadowBlur = 0;

      // Draw a little fish with feet as the logo
      ctx.save();
      ctx.translate(CANVAS_W / 2, 290);
      // Fish body
      const bodyG = ctx.createRadialGradient(0, 0, 2, 0, 0, 24);
      bodyG.addColorStop(0, "#ffdd55");
      bodyG.addColorStop(1, "#e07700");
      ctx.fillStyle = bodyG;
      ctx.beginPath();
      ctx.ellipse(0, 0, 24, 16, 0, 0, Math.PI * 2);
      ctx.fill();
      // Tail
      ctx.fillStyle = "#ff8800";
      ctx.beginPath();
      ctx.moveTo(-22, 0);
      ctx.lineTo(-34, -10);
      ctx.lineTo(-34, 10);
      ctx.closePath();
      ctx.fill();
      // Eye
      ctx.fillStyle = "white";
      ctx.beginPath();
      ctx.arc(12, -4, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#222";
      ctx.beginPath();
      ctx.arc(14, -4, 2.5, 0, Math.PI * 2);
      ctx.fill();
      // Little feet
      ctx.strokeStyle = "#ffaa33";
      ctx.lineWidth = 3;
      ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(-5, 14); ctx.lineTo(-7, 24); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(5, 14); ctx.lineTo(7, 24); ctx.stroke();
      ctx.fillStyle = "#cc3333";
      ctx.beginPath(); ctx.ellipse(-7, 25, 5, 3, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(7, 25, 5, 3, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();

      // Jetpack icon
      ctx.save();
      ctx.translate(CANVAS_W / 2 + 60, 275);
      ctx.fillStyle = "#555";
      ctx.fillRect(-6, -8, 12, 16);
      ctx.fillStyle = "#888";
      ctx.fillRect(-4, -6, 8, 5);
      ctx.fillStyle = "#ff6600";
      ctx.beginPath(); ctx.moveTo(-5, 8); ctx.lineTo(-2, 8); ctx.lineTo(-3.5, 14); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(2, 8); ctx.lineTo(5, 8); ctx.lineTo(3.5, 14); ctx.closePath(); ctx.fill();
      ctx.restore();

      // Lobster icon
      ctx.save();
      ctx.translate(CANVAS_W / 2 - 60, 275);
      drawLobsterSprite(ctx, 0, 0, 1.2);
      ctx.restore();

      ctx.fillStyle = "rgba(150,200,255,0.6)";
      ctx.font = "14px monospace";
      ctx.fillText("Grab jetpacks. Meet the lobster.", CANVAS_W / 2, 350);
      ctx.fillText("Get feet. Survive the current.", CANVAS_W / 2, 370);

      ctx.fillStyle = "rgba(255,255,255,0.8)";
      ctx.font = "bold 18px monospace";
      ctx.fillText("TAP or SPACE to swim", CANVAS_W / 2, 440);

      ctx.fillStyle = "rgba(150,200,255,0.4)";
      ctx.font = "12px monospace";
      ctx.fillText("gravity reverses every ~8 seconds", CANVAS_W / 2, 480);
    } else {
      ctx.fillStyle = "#ff6644";
      ctx.font = "bold 42px 'Courier New', monospace";
      ctx.shadowColor = "rgba(255,50,0,0.4)";
      ctx.shadowBlur = 15;
      ctx.fillText("GAME OVER", CANVAS_W / 2, 180);
      ctx.shadowBlur = 0;

      ctx.fillStyle = "#ffcc33";
      ctx.font = "bold 56px 'Courier New', monospace";
      ctx.fillText(score, CANVAS_W / 2, 280);

      ctx.fillStyle = "rgba(150,200,255,0.7)";
      ctx.font = "16px monospace";
      ctx.fillText(`best: ${best}`, CANVAS_W / 2, 320);

      const g = gameRef.current;
      if (g && g.totalFeetCollected > 0) {
        ctx.fillStyle = "#ffaa44";
        ctx.font = "14px monospace";
        ctx.fillText(`feet received: ${g.totalFeetCollected}`, CANVAS_W / 2, 355);
      }

      ctx.fillStyle = "rgba(255,255,255,0.8)";
      ctx.font = "bold 18px monospace";
      ctx.fillText("TAP or SPACE to retry", CANVAS_W / 2, 430);
    }
    ctx.restore();
  }, [screen, score, best]);

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        minHeight: "100vh",
        background: "#060e18",
        fontFamily: "monospace",
        userSelect: "none",
      }}
    >
      <canvas
        ref={canvasRef}
        width={CANVAS_W}
        height={CANVAS_H}
        onClick={flap}
        onTouchStart={(e) => {
          e.preventDefault();
          flap();
        }}
        style={{
          borderRadius: 12,
          boxShadow: "0 0 40px rgba(13, 95, 138, 0.5), 0 0 80px rgba(10, 61, 92, 0.3)",
          cursor: "pointer",
          maxWidth: "100%",
          maxHeight: "90vh",
        }}
      />
      {screen === "play" && (
        <div style={{ marginTop: 12, color: "rgba(150,200,255,0.5)", fontSize: 13, textAlign: "center" }}>
          {currentFlipped ? (
            <span style={{ color: "#33aaff", fontWeight: "bold", animation: "pulse 1s ease-in-out infinite" }}>
              ↑ REVERSED CURRENT ↑
            </span>
          ) : (
            <span>↓ normal current ↓</span>
          )}
        </div>
      )}
      <style>{`
        @keyframes pulse {
          0%, 100% { opacity: 0.7; }
          50% { opacity: 1; }
        }
      `}</style>
    </div>
  );
}

// === DRAW HELPERS ===

function drawLobsterSprite(ctx, cx, cy, scale) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  // Body
  ctx.fillStyle = "#cc3322";
  ctx.beginPath();
  ctx.ellipse(0, 0, 18, 12, 0, 0, Math.PI * 2);
  ctx.fill();

  // Tail segments
  ctx.fillStyle = "#bb2211";
  for (let i = 1; i <= 4; i++) {
    ctx.beginPath();
    ctx.ellipse(-i * 9, 0, 8 - i, 10 - i * 1.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Tail fan
  ctx.fillStyle = "#dd4433";
  ctx.beginPath();
  ctx.moveTo(-38, 0);
  ctx.lineTo(-50, -10);
  ctx.lineTo(-46, 0);
  ctx.lineTo(-50, 10);
  ctx.closePath();
  ctx.fill();

  // Claws
  ctx.fillStyle = "#dd3322";
  // Left claw arm
  ctx.lineWidth = 4;
  ctx.strokeStyle = "#cc2211";
  ctx.beginPath(); ctx.moveTo(14, -6); ctx.lineTo(28, -18); ctx.stroke();
  // Left claw pincer
  ctx.fillStyle = "#ee4433";
  ctx.beginPath();
  ctx.ellipse(32, -22, 8, 5, -0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#cc3322";
  ctx.beginPath();
  ctx.moveTo(28, -24);
  ctx.lineTo(40, -28);
  ctx.lineTo(36, -22);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(28, -20);
  ctx.lineTo(40, -16);
  ctx.lineTo(36, -22);
  ctx.closePath();
  ctx.fill();

  // Right claw arm
  ctx.beginPath(); ctx.moveTo(14, 6); ctx.lineTo(28, 18); ctx.stroke();
  // Right claw pincer
  ctx.fillStyle = "#ee4433";
  ctx.beginPath();
  ctx.ellipse(32, 22, 8, 5, 0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#cc3322";
  ctx.beginPath();
  ctx.moveTo(28, 24);
  ctx.lineTo(40, 28);
  ctx.lineTo(36, 22);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(28, 20);
  ctx.lineTo(40, 16);
  ctx.lineTo(36, 22);
  ctx.closePath();
  ctx.fill();

  // Eyes
  ctx.fillStyle = "white";
  ctx.beginPath(); ctx.arc(12, -6, 4, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(12, 6, 4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#111";
  ctx.beginPath(); ctx.arc(13, -6, 2, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(13, 6, 2, 0, Math.PI * 2); ctx.fill();

  // Eye stalks
  ctx.strokeStyle = "#cc2211";
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(8, -4); ctx.lineTo(12, -10); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(8, 4); ctx.lineTo(12, 10); ctx.stroke();

  // Legs
  ctx.strokeStyle = "#bb2211";
  ctx.lineWidth = 2;
  for (let i = 0; i < 4; i++) {
    const lx = -5 + i * 6;
    ctx.beginPath(); ctx.moveTo(lx, 10); ctx.lineTo(lx - 3, 20); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(lx, -10); ctx.lineTo(lx - 3, -20); ctx.stroke();
  }

  // Shell highlight
  ctx.fillStyle = "rgba(255,150,100,0.3)";
  ctx.beginPath();
  ctx.ellipse(-2, -3, 10, 5, -0.3, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawBackground(ctx, g) {
  const bgGrad = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
  if (g.flipped) {
    bgGrad.addColorStop(0, "#0a2a4a");
    bgGrad.addColorStop(0.5, "#1a4a6a");
    bgGrad.addColorStop(1, "#0d3d5c");
  } else {
    bgGrad.addColorStop(0, "#0a3d5c");
    bgGrad.addColorStop(0.5, "#0d5f8a");
    bgGrad.addColorStop(1, "#0a2a4a");
  }
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  if (g.hasFeet) {
    ctx.fillStyle = `rgba(255, 200, 100, ${0.03 + Math.sin(g.frame * 0.05) * 0.02})`;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  }

  ctx.save();
  ctx.globalAlpha = 0.04;
  for (let i = 0; i < 5; i++) {
    const rx = 60 + i * 80;
    ctx.beginPath();
    ctx.moveTo(rx, 0);
    ctx.lineTo(rx + 40 + Math.sin(g.frame * 0.01 + i) * 15, CANVAS_H);
    ctx.lineTo(rx - 20 + Math.sin(g.frame * 0.01 + i) * 15, CANVAS_H);
    ctx.closePath();
    ctx.fillStyle = "#88ccff";
    ctx.fill();
  }
  ctx.restore();
}

function drawBubbles(ctx, g) {
  for (const b of g.bubbles) {
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(150, 210, 255, ${0.15 + b.r * 0.03})`;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(b.x - b.r * 0.3, b.y - b.r * 0.3, b.r * 0.25, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(200, 240, 255, 0.15)";
    ctx.fill();
  }
}

function drawSeaweed(ctx, g) {
  ctx.save();
  for (let i = 0; i < 12; i++) {
    const sx = i * 38 + 10;
    const sway = Math.sin(g.frame * 0.02 + i * 0.8) * 8;
    ctx.beginPath();
    ctx.moveTo(sx, CANVAS_H);
    ctx.quadraticCurveTo(sx + sway, CANVAS_H - 35, sx + sway * 0.5, CANVAS_H - 55 - (i % 3) * 10);
    ctx.strokeStyle = "rgba(20, 120, 60, 0.35)";
    ctx.lineWidth = 5 + (i % 2) * 3;
    ctx.lineCap = "round";
    ctx.stroke();
  }
  ctx.restore();
}

function drawPipes(ctx, g) {
  for (const p of g.pipes) {
    const topH = p.gapY;
    const coralGrad = ctx.createLinearGradient(p.x, 0, p.x + PIPE_W, 0);
    coralGrad.addColorStop(0, "#c44040");
    coralGrad.addColorStop(0.5, "#e06050");
    coralGrad.addColorStop(1, "#a03535");
    ctx.fillStyle = coralGrad;
    roundedRect(ctx, p.x, 0, PIPE_W, topH, 0, 0, 8, 8);
    ctx.fillStyle = "#d05555";
    roundedRect(ctx, p.x - 5, topH - 18, PIPE_W + 10, 18, 6, 6, 6, 6);
    ctx.fillStyle = "rgba(255,150,150,0.3)";
    for (let d = 0; d < topH - 30; d += 20) {
      ctx.beginPath(); ctx.arc(p.x + 15, d + 10, 3, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(p.x + PIPE_W - 15, d + 20, 2.5, 0, Math.PI * 2); ctx.fill();
    }

    const botY = p.gapY + GAP;
    const botH = CANVAS_H - botY;
    ctx.fillStyle = coralGrad;
    roundedRect(ctx, p.x, botY, PIPE_W, botH, 8, 8, 0, 0);
    ctx.fillStyle = "#d05555";
    roundedRect(ctx, p.x - 5, botY, PIPE_W + 10, 18, 6, 6, 6, 6);
    ctx.fillStyle = "rgba(255,150,150,0.3)";
    for (let d = 30; d < botH; d += 20) {
      ctx.beginPath(); ctx.arc(p.x + 15, botY + d, 3, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(p.x + PIPE_W - 15, botY + d + 10, 2.5, 0, Math.PI * 2); ctx.fill();
    }
  }
}

function drawJetpacks(ctx, g) {
  for (const jp of g.jetpacks) {
    if (jp.collected) continue;
    const bobY = jp.y + Math.sin(jp.bobPhase) * 6;
    ctx.save();
    ctx.translate(jp.x + jp.w / 2, bobY + jp.h / 2);

    ctx.shadowColor = "#ff8800";
    ctx.shadowBlur = 15 + Math.sin(jp.bobPhase * 2) * 5;

    ctx.fillStyle = "#555";
    roundedRectCentered(ctx, 0, 0, 18, 22, 4);
    ctx.fillStyle = "#888";
    roundedRectCentered(ctx, 0, -2, 14, 8, 3);
    // Straps
    ctx.strokeStyle = "#aaa";
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(-7, -4); ctx.lineTo(-9, 6); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(7, -4); ctx.lineTo(9, 6); ctx.stroke();

    ctx.fillStyle = "#666";
    ctx.fillRect(-8, 8, 5, 6);
    ctx.fillRect(3, 8, 5, 6);

    const fl = Math.sin(g.frame * 0.4) * 3;
    ctx.fillStyle = "#ff6600";
    ctx.beginPath(); ctx.moveTo(-7, 14); ctx.lineTo(-4, 14); ctx.lineTo(-5.5, 20 + fl); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(4, 14); ctx.lineTo(7, 14); ctx.lineTo(5.5, 20 + fl); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#ffcc00";
    ctx.beginPath(); ctx.moveTo(-6.5, 14); ctx.lineTo(-4.5, 14); ctx.lineTo(-5.5, 17 + fl * 0.5); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(4.5, 14); ctx.lineTo(6.5, 14); ctx.lineTo(5.5, 17 + fl * 0.5); ctx.closePath(); ctx.fill();

    ctx.shadowBlur = 0;
    ctx.restore();
  }
}

function drawParticles(ctx, g) {
  for (const p of g.particles) {
    const alpha = (p.life / p.maxLife) * 0.5;
    const r = p.r * (p.life / p.maxLife);
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.fillStyle = p.color === "feet"
      ? `rgba(255, 200, 100, ${alpha})`
      : `rgba(170, 220, 255, ${alpha})`;
    ctx.fill();
  }
}

function drawFish(ctx, g) {
  ctx.save();
  ctx.translate(FISH_X, g.fishY);
  ctx.rotate(g.fishAngle);

  // Jetpack on fish back
  if (g.hasJetpackVisual) {
    ctx.save();
    ctx.translate(-8, 0);
    ctx.fillStyle = "#555";
    ctx.fillRect(-6, -7, 10, 14);
    ctx.fillStyle = "#888";
    ctx.fillRect(-4, -5, 6, 5);
    const fl = Math.sin(g.frame * 0.5) * 2;
    ctx.fillStyle = "#ff6600";
    ctx.beginPath(); ctx.moveTo(-5, 7); ctx.lineTo(-1, 7); ctx.lineTo(-3, 13 + fl); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(1, 7); ctx.lineTo(5, 7); ctx.lineTo(3, 13 + fl); ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  // Body
  const bodyGrad = ctx.createRadialGradient(0, 0, 2, 0, 0, FISH_W * 0.6);
  if (g.hasFeet) {
    bodyGrad.addColorStop(0, "#ffdd55");
    bodyGrad.addColorStop(0.6, "#ffaa22");
    bodyGrad.addColorStop(1, "#dd8800");
  } else {
    bodyGrad.addColorStop(0, "#ffcc33");
    bodyGrad.addColorStop(0.6, "#ff9900");
    bodyGrad.addColorStop(1, "#e07700");
  }
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.ellipse(0, 0, FISH_W / 2, FISH_H / 2, 0, 0, Math.PI * 2);
  ctx.fill();

  // Scales pattern
  ctx.save();
  ctx.globalAlpha = 0.1;
  ctx.fillStyle = "#fff";
  for (let sx = -12; sx < 12; sx += 8) {
    for (let sy = -6; sy < 8; sy += 7) {
      ctx.beginPath();
      ctx.arc(sx, sy, 3, 0, Math.PI);
      ctx.stroke();
    }
  }
  ctx.restore();

  // Sheen
  ctx.fillStyle = "rgba(255,255,200,0.25)";
  ctx.beginPath();
  ctx.ellipse(-3, -5, FISH_W * 0.3, FISH_H * 0.2, -0.3, 0, Math.PI * 2);
  ctx.fill();

  // Tail
  const tailWag = Math.sin(g.tailPhase) * 5;
  ctx.fillStyle = g.hasFeet ? "#ee9911" : "#ff8800";
  ctx.beginPath();
  ctx.moveTo(-FISH_W / 2 + 2, 0);
  ctx.lineTo(-FISH_W / 2 - 12, -10 + tailWag);
  ctx.lineTo(-FISH_W / 2 - 12, 10 + tailWag);
  ctx.closePath();
  ctx.fill();

  // Dorsal fin
  ctx.fillStyle = g.hasFeet ? "#ddaa22" : "#ee8800";
  ctx.beginPath();
  ctx.moveTo(-5, -FISH_H / 2 + 2);
  ctx.lineTo(5, -FISH_H / 2 - 7);
  ctx.lineTo(10, -FISH_H / 2 + 2);
  ctx.closePath();
  ctx.fill();

  // === FEET ===
  if (g.hasFeet) {
    const kickL = Math.sin(g.feetKickPhase) * 8;
    const kickR = Math.sin(g.feetKickPhase + Math.PI) * 8;

    // Left leg
    ctx.strokeStyle = "#ffaa33";
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-6, FISH_H / 2 - 2);
    ctx.lineTo(-8 + kickL * 0.3, FISH_H / 2 + 10);
    ctx.stroke();

    // Left sneaker
    ctx.fillStyle = "#cc3333";
    ctx.beginPath();
    ctx.ellipse(-8 + kickL * 0.3, FISH_H / 2 + 14, 7, 4, kickL * 0.03, 0, Math.PI * 2);
    ctx.fill();
    // Sole
    ctx.fillStyle = "#eeeeee";
    ctx.beginPath();
    ctx.ellipse(-8 + kickL * 0.3, FISH_H / 2 + 17, 7, 2, kickL * 0.03, 0, Math.PI);
    ctx.fill();
    // Lace
    ctx.strokeStyle = "white";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-10 + kickL * 0.3, FISH_H / 2 + 12);
    ctx.lineTo(-6 + kickL * 0.3, FISH_H / 2 + 12);
    ctx.stroke();

    // Right leg
    ctx.strokeStyle = "#ffaa33";
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(6, FISH_H / 2 - 2);
    ctx.lineTo(8 + kickR * 0.3, FISH_H / 2 + 10);
    ctx.stroke();

    // Right sneaker
    ctx.fillStyle = "#cc3333";
    ctx.beginPath();
    ctx.ellipse(8 + kickR * 0.3, FISH_H / 2 + 14, 7, 4, kickR * 0.03, 0, Math.PI * 2);
    ctx.fill();
    // Sole
    ctx.fillStyle = "#eeeeee";
    ctx.beginPath();
    ctx.ellipse(8 + kickR * 0.3, FISH_H / 2 + 17, 7, 2, kickR * 0.03, 0, Math.PI);
    ctx.fill();
    // Lace
    ctx.strokeStyle = "white";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(6 + kickR * 0.3, FISH_H / 2 + 12);
    ctx.lineTo(10 + kickR * 0.3, FISH_H / 2 + 12);
    ctx.stroke();

    // Feet fading warning
    if (g.feetTimer < 120) {
      const blink = Math.sin(g.frame * 0.3) > 0;
      if (blink) {
        ctx.strokeStyle = "rgba(255,100,50,0.5)";
        ctx.lineWidth = 2;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.ellipse(0, FISH_H / 2 + 10, 22, 14, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }
  }

  // Eye
  ctx.fillStyle = "white";
  ctx.beginPath();
  ctx.arc(FISH_W / 2 - 10, -4, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = g.hasFeet ? "#111" : "#222";
  ctx.beginPath();
  ctx.arc(FISH_W / 2 - 8, -4, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "white";
  ctx.beginPath();
  ctx.arc(FISH_W / 2 - 7, -5, 1.2, 0, Math.PI * 2);
  ctx.fill();

  // Mouth - happy when has feet
  ctx.strokeStyle = "#cc6600";
  ctx.lineWidth = 1.5;
  if (g.hasFeet) {
    ctx.beginPath();
    ctx.arc(FISH_W / 2 - 2, 3, 4, 0, Math.PI);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(FISH_W / 2 - 2, 2, 3, 0, Math.PI * 0.7);
    ctx.stroke();
  }

  ctx.restore();
}

function drawHUD(ctx, g) {
  if (g.flipWarning) {
    const pulse = Math.sin(g.frame * 0.15) * 0.3 + 0.7;
    ctx.save();
    ctx.globalAlpha = pulse;
    ctx.fillStyle = g.flipped ? "#33aaff" : "#ff6644";
    ctx.font = "bold 18px monospace";
    ctx.textAlign = "center";
    ctx.fillText(g.flipped ? "▼ CURRENT SHIFTING ▼" : "▲ CURRENT SHIFTING ▲", CANVAS_W / 2, 40);
    ctx.restore();
  }

  // Feet power bar
  if (g.hasFeet) {
    const barW = 120;
    const barH = 8;
    const barX = CANVAS_W / 2 - barW / 2;
    const barY = CANVAS_H - 30;
    const pct = g.feetTimer / FEET_BOOST_DURATION;

    ctx.fillStyle = "rgba(0,0,0,0.3)";
    roundedRectSimple(ctx, barX - 1, barY - 1, barW + 2, barH + 2, 5);
    ctx.fillStyle = pct > 0.2 ? "#ffaa33" : "#ff4444";
    roundedRectSimple(ctx, barX, barY, Math.max(0, barW * pct), barH, 4);

    ctx.fillStyle = "rgba(255,255,255,0.7)";
    ctx.font = "bold 10px monospace";
    ctx.textAlign = "center";
    ctx.fillText("FEET POWER", CANVAS_W / 2, barY - 5);
  }

  ctx.save();
  ctx.globalAlpha = 0.5;
  ctx.fillStyle = "rgba(150,200,255,0.8)";
  ctx.font = "12px monospace";
  ctx.textAlign = "right";
  ctx.fillText(g.flipped ? "↑ current: UP" : "↓ current: DOWN", CANVAS_W - 12, CANVAS_H - 45);
  ctx.restore();

  ctx.save();
  ctx.fillStyle = "rgba(255,255,255,0.9)";
  ctx.font = "bold 36px 'Courier New', monospace";
  ctx.textAlign = "center";
  ctx.shadowColor = "rgba(0,0,0,0.4)";
  ctx.shadowBlur = 6;
  ctx.fillText(g.score, CANVAS_W / 2, 70);
  ctx.restore();
}

function roundedRect(ctx, x, y, w, h, tlr, trr, brr, blr) {
  ctx.beginPath();
  ctx.moveTo(x + tlr, y);
  ctx.lineTo(x + w - trr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + trr);
  ctx.lineTo(x + w, y + h - brr);
  ctx.quadraticCurveTo(x + w, y + h, x + w - brr, y + h);
  ctx.lineTo(x + blr, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - blr);
  ctx.lineTo(x, y + tlr);
  ctx.quadraticCurveTo(x, y, x + tlr, y);
  ctx.closePath();
  ctx.fill();
}

function roundedRectCentered(ctx, cx, cy, w, h, r) {
  roundedRectSimple(ctx, cx - w / 2, cy - h / 2, w, h, r);
}

function roundedRectSimple(ctx, x, y, w, h, r) {
  if (w < 0) w = 0;
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
  ctx.fill();
}
