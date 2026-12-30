import React, { useRef, useState, useMemo, useEffect, useLayoutEffect } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, Text, Html, Environment, Lightformer, ContactShadows } from '@react-three/drei';
import * as THREE from 'three';
import { EquationItem, ZeroPair } from '../types';
import { toFraction } from '../utils/fractionUtils';
import { RichMathText } from './MathText';

// --- REUSABLE MATH HELPERS (ZERO GC IN RENDER LOOP) ---
const _targetVec = new THREE.Vector3();
const _dispVec = new THREE.Vector3();
const _accelVec = new THREE.Vector3();
const _velScaled = new THREE.Vector3();

// --- SCENE DIMENSIONS ---
const GROUND_Y = -5.0;
const ARM_LENGTH = 7.15;
const PLATE_RADIUS = 4.65;
const SPREADER_WIDTH = 9.7;
const PIVOT_WORLD_Y = 3.45;
const BEAM_TO_SPREADER_Y = -1.35;
const SPREADER_TO_PLATE_Y = -4.65;
const TOTAL_PLATE_Y = BEAM_TO_SPREADER_Y + SPREADER_TO_PLATE_Y; // -6.0
const ORBIT_TARGET: [number, number, number] = [0, -0.7, 0];

// --- PROCEDURAL TEXTURES ---

function createBrushedPanTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Soft metallic ceramic radial gradient
  const grad = ctx.createRadialGradient(size / 2, size / 2, 16, size / 2, size / 2, size / 2);
  grad.addColorStop(0, '#f8fafc');
  grad.addColorStop(0.68, '#e2e8f0');
  grad.addColorStop(0.92, '#cbd5e1');
  grad.addColorStop(1, '#94a3b8');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Concentric lathe grooves
  for (let r = 24; r < size / 2; r += 3.5) {
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, r, 0, Math.PI * 2);
    ctx.strokeStyle = r % 2 === 0 ? 'rgba(255,255,255,0.22)' : 'rgba(100,116,139,0.09)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  // Subtle calibration crosshair rings
  [size * 0.19, size * 0.34, size * 0.44].forEach((radius) => {
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, radius, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(71,85,105,0.16)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createPlinthTexture(): THREE.CanvasTexture {
  const width = 512;
  const height = 256;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 0, width, height);

  // Subtle brushed dark slate / walnut grain
  for (let i = 0; i < 240; i++) {
    const y = (i / 240) * height;
    const alpha = 0.02 + Math.random() * 0.04;
    ctx.fillStyle = i % 3 === 0 ? `rgba(255,255,255,${alpha})` : `rgba(2,6,23,${alpha * 2.2})`;
    ctx.fillRect(0, y, width, 1 + Math.random() * 1.8);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

function createDialTexture(): THREE.CanvasTexture {
  const width = 512;
  const height = 160;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  // Warm ivory enamel dial face
  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(1, '#e2e8f0');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Brass hairline border
  ctx.strokeStyle = '#b45309';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, width - 8, height - 8);

  // Tick marks
  const centerX = width / 2;
  for (let i = -10; i <= 10; i++) {
    const x = centerX + i * 21;
    const isMajor = i % 5 === 0;
    const isCenter = i === 0;
    ctx.beginPath();
    ctx.moveTo(x, 22);
    ctx.lineTo(x, isCenter ? 92 : isMajor ? 72 : 50);
    ctx.strokeStyle = isCenter ? '#059669' : isMajor ? '#0f172a' : '#64748b';
    ctx.lineWidth = isCenter ? 6 : isMajor ? 3.5 : 2;
    ctx.stroke();
  }

  // Zero label
  ctx.fillStyle = '#047857';
  ctx.font = '800 42px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('0', centerX, 138);

  // Side markers
  ctx.fillStyle = '#64748b';
  ctx.font = '700 32px system-ui, -apple-system, sans-serif';
  ctx.fillText('−', centerX - 180, 132);
  ctx.fillText('+', centerX + 180, 132);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// --- PROCEDURAL GEOMETRIES (CREATED ONCE & SHARED) ---

const PAWN_TOTAL_HEIGHT = 2.35;

function getPawnProfilePoints(): THREE.Vector2[] {
  // Bottom sits strictly at y = 0.0, crown top at y = 2.35
  const points: THREE.Vector2[] = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.7, 0.0),
    new THREE.Vector2(0.73, 0.06),
    new THREE.Vector2(0.71, 0.16),
    new THREE.Vector2(0.62, 0.28),
    new THREE.Vector2(0.56, 0.36),
    new THREE.Vector2(0.57, 0.43),
    new THREE.Vector2(0.46, 0.56),
    new THREE.Vector2(0.37, 0.85),
    new THREE.Vector2(0.3, 1.18),
    // Lower collar ring
    new THREE.Vector2(0.44, 1.24),
    new THREE.Vector2(0.45, 1.32),
    new THREE.Vector2(0.3, 1.39),
    // Upper collar lip
    new THREE.Vector2(0.36, 1.44),
    new THREE.Vector2(0.28, 1.5),
  ];

  // Smooth crown sphere head centered at y = 1.88, radius = 0.47
  const headCenterY = 1.88;
  const headR = 0.47;
  const startAngle = -Math.asin((headCenterY - 1.5) / headR);
  const steps = 18;
  for (let i = 0; i <= steps; i++) {
    const a = startAngle + (i / steps) * (Math.PI / 2 - startAngle);
    const r = Math.max(0.0, Math.cos(a) * headR);
    const y = headCenterY + Math.sin(a) * headR;
    points.push(new THREE.Vector2(r, y));
  }
  return points;
}

const PAWN_PROFILE = getPawnProfilePoints();

function getPawnRadiusAtY(targetY: number): number {
  const y = THREE.MathUtils.clamp(targetY, 0, PAWN_TOTAL_HEIGHT);
  for (let i = 0; i < PAWN_PROFILE.length - 1; i++) {
    const p1 = PAWN_PROFILE[i];
    const p2 = PAWN_PROFILE[i + 1];
    if (y >= p1.y && y <= p2.y) {
      const span = p2.y - p1.y;
      if (span < 0.0001) return Math.max(p1.x, p2.x);
      const t = (y - p1.y) / span;
      return THREE.MathUtils.lerp(p1.x, p2.x, t);
    }
  }
  return 0.0;
}

function buildClippedPawnGeometry(fraction: number): THREE.LatheGeometry {
  const cutY = THREE.MathUtils.clamp(fraction, 0.06, 0.99) * PAWN_TOTAL_HEIGHT;
  const pts: THREE.Vector2[] = [];

  for (let i = 0; i < PAWN_PROFILE.length; i++) {
    const p = PAWN_PROFILE[i];
    if (p.y <= cutY) {
      pts.push(new THREE.Vector2(p.x, p.y));
    } else {
      const cutR = getPawnRadiusAtY(cutY);
      pts.push(new THREE.Vector2(cutR, cutY));
      pts.push(new THREE.Vector2(0.0, cutY));
      break;
    }
  }

  // Safety close if cutY hits exact top
  if (pts.length > 0 && pts[pts.length - 1].x > 0.001) {
    const lastY = pts[pts.length - 1].y;
    pts.push(new THREE.Vector2(0.0, lastY));
  }

  const geo = new THREE.LatheGeometry(pts, 36);
  geo.computeVertexNormals();
  return geo;
}

function buildPawnGeometry(): THREE.LatheGeometry {
  const geo = new THREE.LatheGeometry(PAWN_PROFILE, 40);
  geo.computeVertexNormals();
  return geo;
}

function buildRoundedCubeGeometry(size: number, radius = 0.14, bevel = 0.09): THREE.ExtrudeGeometry {
  const half = size / 2 - bevel;
  const shape = new THREE.Shape();
  shape.moveTo(-half + radius, -half);
  shape.lineTo(half - radius, -half);
  shape.quadraticCurveTo(half, -half, half, -half + radius);
  shape.lineTo(half, half - radius);
  shape.quadraticCurveTo(half, half, half - radius, half);
  shape.lineTo(-half + radius, half);
  shape.quadraticCurveTo(-half, half, -half, half - radius);
  shape.lineTo(-half, -half + radius);
  shape.quadraticCurveTo(-half, -half, -half + radius, -half);

  const depth = size - bevel * 2;
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelOffset: 0,
    bevelSegments: 5,
    curveSegments: 10,
  });
  geo.center();
  // Shift up so bottom sits flush at y = 0
  geo.translate(0, size / 2, 0);
  geo.computeVertexNormals();
  return geo;
}

function buildTaperedBeamGeometry(armLen: number): THREE.ExtrudeGeometry {
  const totalHalf = armLen + 0.85;
  const shape = new THREE.Shape();
  // Sculpted scientific arch beam silhouette (thicker center, tapered ends)
  shape.moveTo(-totalHalf, -0.2);
  shape.lineTo(-armLen, -0.34);
  shape.quadraticCurveTo(-armLen * 0.45, -0.5, -0.75, -0.56);
  shape.lineTo(0.75, -0.56);
  shape.quadraticCurveTo(armLen * 0.45, -0.5, armLen, -0.34);
  shape.lineTo(totalHalf, -0.2);
  shape.lineTo(totalHalf, 0.24);
  shape.lineTo(armLen, 0.34);
  shape.quadraticCurveTo(armLen * 0.42, 0.52, 0.65, 0.66);
  shape.lineTo(0, 0.78);
  shape.lineTo(-0.65, 0.66);
  shape.quadraticCurveTo(-armLen * 0.42, 0.52, -armLen, 0.34);
  shape.lineTo(-totalHalf, 0.24);
  shape.closePath();

  // Lightening cutouts for authentic laboratory scale aesthetic
  [-4.4, -2.35, 2.35, 4.4].forEach((cx) => {
    const hole = new THREE.Path();
    const w = Math.abs(cx) > 3.5 ? 0.68 : 0.72;
    const h = Math.abs(cx) > 3.5 ? 0.14 : 0.18;
    hole.absellipse(cx, 0.02, w, h, 0, Math.PI * 2, false, 0);
    shape.holes.push(hole);
  });

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.46,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.05,
    bevelSegments: 3,
    curveSegments: 16,
  });
  geo.translate(0, 0, -0.23);
  geo.computeVertexNormals();
  return geo;
}

function buildColumnGeometry(height: number): THREE.LatheGeometry {
  // Bottom at y = 0, top at y = height
  const s = height / 7.22;
  const pts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(1.22, 0.0),
    new THREE.Vector2(1.22, 0.22 * s),
    new THREE.Vector2(0.95, 0.42 * s),
    new THREE.Vector2(0.84, 0.68 * s),
    new THREE.Vector2(0.92, 0.85 * s),
    new THREE.Vector2(0.76, 1.05 * s),
    new THREE.Vector2(0.58, 2.6 * s),
    new THREE.Vector2(0.52, 3.8 * s),
    new THREE.Vector2(0.66, 4.05 * s),
    new THREE.Vector2(0.5, 4.3 * s),
    new THREE.Vector2(0.42, 6.2 * s),
    new THREE.Vector2(0.56, 6.5 * s),
    new THREE.Vector2(0.68, 6.72 * s),
    new THREE.Vector2(0.68, 6.92 * s),
    new THREE.Vector2(0.0, 6.92 * s),
  ];
  const geo = new THREE.LatheGeometry(pts, 40);
  geo.computeVertexNormals();
  return geo;
}

function buildPanGeometry(radius: number): THREE.LatheGeometry {
  // Top flat center resting surface strictly at y = 0.0 so pieces never float or clip
  const pts = [
    new THREE.Vector2(0.0, -0.24),
    new THREE.Vector2(radius * 0.62, -0.22),
    new THREE.Vector2(radius * 0.9, -0.14),
    new THREE.Vector2(radius + 0.14, 0.04),
    new THREE.Vector2(radius + 0.2, 0.14),
    new THREE.Vector2(radius + 0.14, 0.2),
    new THREE.Vector2(radius + 0.02, 0.18),
    new THREE.Vector2(radius - 0.16, 0.0),
    new THREE.Vector2(0.0, 0.0),
  ];
  const geo = new THREE.LatheGeometry(pts, 56);
  geo.computeVertexNormals();
  return geo;
}

function buildRoundedPlinthGeometry(w: number, d: number, h: number, r = 0.35): THREE.ExtrudeGeometry {
  const hw = w / 2;
  const hd = d / 2;
  const shape = new THREE.Shape();
  shape.moveTo(-hw + r, -hd);
  shape.lineTo(hw - r, -hd);
  shape.quadraticCurveTo(hw, -hd, hw, -hd + r);
  shape.lineTo(hw, hd - r);
  shape.quadraticCurveTo(hw, hd, hw - r, hd);
  shape.lineTo(-hw + r, hd);
  shape.quadraticCurveTo(-hw, hd, -hw, hd - r);
  shape.lineTo(-hw, -hd + r);
  shape.quadraticCurveTo(-hw, -hd, -hw + r, -hd);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: h,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.05,
    bevelSegments: 3,
    curveSegments: 10,
  });
  geo.rotateX(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

function buildArchSpreaderGeometry(width: number): THREE.TubeGeometry {
  const hw = width / 2;
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-hw, -0.35, 0),
    new THREE.Vector3(-hw * 0.72, -0.02, 0),
    new THREE.Vector3(0, 0.24, 0),
    new THREE.Vector3(hw * 0.72, -0.02, 0),
    new THREE.Vector3(hw, -0.35, 0),
  ]);
  return new THREE.TubeGeometry(curve, 32, 0.12, 14, false);
}

// --- VISUAL PIECE COMPONENTS ---

const PawnMesh: React.FC<{ color: string; isNegative: boolean; geometry: THREE.LatheGeometry }> = ({
  color,
  isNegative,
  geometry,
}) => (
  <group>
    <mesh geometry={geometry} castShadow receiveShadow>
      <meshPhysicalMaterial
        color={color}
        roughness={isNegative ? 0.28 : 0.2}
        metalness={0.04}
        clearcoat={isNegative ? 0.65 : 0.9}
        clearcoatRoughness={0.14}
        reflectivity={0.85}
      />
    </mesh>
    {/* Subtle trim ring on base for visual definition, especially on white pawns */}
    <mesh position={[0, 0.12, 0]} rotation={[Math.PI / 2, 0, 0]}>
      <torusGeometry args={[0.72, 0.024, 10, 36]} />
      <meshStandardMaterial
        color={isNegative ? '#64748b' : '#93c5fd'}
        roughness={0.35}
        metalness={0.4}
      />
    </mesh>
  </group>
);

const GlassFractionalPawn: React.FC<{
  color: string;
  isNegative: boolean;
  fraction: number;
  denominator: number;
  shellGeometry: THREE.LatheGeometry;
}> = ({ color, isNegative, fraction, denominator, shellGeometry }) => {
  const fillGeo = useMemo(() => buildClippedPawnGeometry(fraction), [fraction]);

  useEffect(() => {
    return () => {
      fillGeo.dispose();
    };
  }, [fillGeo]);

  const fillY = THREE.MathUtils.clamp(fraction, 0.06, 0.99) * PAWN_TOTAL_HEIGHT;
  const meniscusR = getPawnRadiusAtY(fillY) * 0.935;
  const gradCount = denominator >= 2 && denominator <= 8 ? denominator : 0;

  return (
    <group>
      {/* Solid inner colored liquid fill from base up to exact fraction height */}
      <mesh geometry={fillGeo} scale={[0.93, 1, 0.93]} castShadow receiveShadow renderOrder={1}>
        <meshPhysicalMaterial
          color={isNegative ? '#cbd5e1' : color}
          roughness={0.22}
          metalness={0.05}
          clearcoat={0.75}
          clearcoatRoughness={0.14}
        />
      </mesh>

      {/* Crisp bright meniscus surface ring marking the exact fill level */}
      {meniscusR > 0.08 && (
        <mesh position={[0, fillY, 0]} rotation={[Math.PI / 2, 0, 0]} renderOrder={2}>
          <torusGeometry args={[meniscusR, 0.028, 10, 32]} />
          <meshStandardMaterial
            color={isNegative ? '#475569' : '#93c5fd'}
            emissive={isNegative ? '#334155' : '#3b82f6'}
            emissiveIntensity={0.25}
            roughness={0.25}
          />
        </mesh>
      )}

      {/* Horizontal graduation rings showing denominator divisions on the glass shell */}
      {gradCount > 0 &&
        Array.from({ length: gradCount - 1 }, (_, i) => {
          const yTick = ((i + 1) / gradCount) * PAWN_TOTAL_HEIGHT;
          const rTick = getPawnRadiusAtY(yTick) + 0.012;
          if (rTick < 0.14) return null;
          return (
            <mesh key={i} position={[0, yTick, 0]} rotation={[Math.PI / 2, 0, 0]} renderOrder={3}>
              <torusGeometry args={[rTick, 0.013, 8, 32]} />
              <meshStandardMaterial
                color={isNegative ? '#64748b' : '#1e3a8a'}
                transparent
                opacity={0.48}
                roughness={0.4}
              />
            </mesh>
          );
        })}

      {/* Outer translucent glass pawn casing */}
      <mesh geometry={shellGeometry} renderOrder={4}>
        <meshPhysicalMaterial
          color={isNegative ? '#e2e8f0' : '#dbeafe'}
          transparent
          opacity={0.26}
          depthWrite={false}
          roughness={0.08}
          metalness={0.08}
          clearcoat={1.0}
          clearcoatRoughness={0.06}
          reflectivity={0.95}
          side={THREE.FrontSide}
        />
      </mesh>

      {/* Crisp bottom rim so the glass pawn silhouette is grounded */}
      <mesh position={[0, 0.04, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.73, 0.032, 10, 36]} />
        <meshStandardMaterial
          color={isNegative ? '#475569' : '#1d4ed8'}
          roughness={0.35}
          metalness={0.35}
        />
      </mesh>
    </group>
  );
};

/**
 * True stacked numerator / horizontal bar / denominator label in 3D space (never uses diagonal "/").
 */
const FractionText3D: React.FC<{
  fraction: string;
  sign?: string;
  suffix?: string;
  position: [number, number, number];
  size?: number;
  color: string;
  outlineColor: string;
  outlineWidth?: number;
}> = ({ fraction, sign = '', suffix = '', position, size = 0.48, color, outlineColor, outlineWidth = 0.045 }) => {
  const [num, den] = fraction.split('/');
  const barWidth = Math.max(num.length, den.length) * size * 0.72 + size * 0.25;
  const barOffsetX = (sign ? size * 0.22 : 0) - (suffix ? size * 0.24 : 0);

  return (
    <group position={position}>
      {sign && (
        <Text
          position={[barOffsetX - barWidth / 2 - size * 0.34, 0, 0]}
          fontSize={size * 1.1}
          color={color}
          outlineWidth={outlineWidth}
          outlineColor={outlineColor}
          fontWeight={900}
          anchorX="center"
          anchorY="middle"
        >
          {sign}
        </Text>
      )}
      {/* Numerator */}
      <Text
        position={[barOffsetX, size * 0.56, 0]}
        fontSize={size * 0.92}
        color={color}
        outlineWidth={outlineWidth}
        outlineColor={outlineColor}
        fontWeight={900}
        anchorX="center"
        anchorY="middle"
      >
        {num}
      </Text>
      {/* Crisp horizontal fraction bar */}
      <mesh position={[barOffsetX, 0, 0.005]}>
        <boxGeometry args={[barWidth, size * 0.13, 0.014]} />
        <meshBasicMaterial color={color} />
      </mesh>
      {/* Denominator */}
      <Text
        position={[barOffsetX, -size * 0.56, 0]}
        fontSize={size * 0.92}
        color={color}
        outlineWidth={outlineWidth}
        outlineColor={outlineColor}
        fontWeight={900}
        anchorX="center"
        anchorY="middle"
      >
        {den}
      </Text>
      {suffix && (
        <Text
          position={[barOffsetX + barWidth / 2 + size * 0.42, 0, 0]}
          fontSize={size * 1.18}
          color={color}
          outlineWidth={outlineWidth}
          outlineColor={outlineColor}
          fontWeight={900}
          anchorX="center"
          anchorY="middle"
        >
          {suffix}
        </Text>
      )}
    </group>
  );
};

const Pawn: React.FC<{ color: string; value: number; geometry: THREE.LatheGeometry; isDark?: boolean }> = ({
  color,
  value,
  geometry,
  isDark = false,
}) => {
  const absVal = Math.abs(value);
  const isGrouped = absVal > 3.5 && Math.abs(absVal - Math.round(absVal)) < 0.005;
  const fractionStr = toFraction(absVal);
  const isPureFraction = absVal > 0.005 && absVal < 0.995 && fractionStr.includes('/');
  const denominator = fractionStr.includes('/') ? parseInt(fractionStr.split('/')[1], 10) || 0 : 0;

  const isNegative = value < 0;
  const showLabel = Math.abs(absVal - 1) > 0.01 || isGrouped || isNegative;
  const labelColor = isDark
    ? isNegative ? '#f1f5f9' : '#93c5fd'
    : isNegative ? '#334155' : '#1e3a8a';
  const labelOutline = isDark ? '#0f172a' : '#ffffff';

  const displayVal = fractionStr === '1' ? '' : fractionStr;
  const displayStr = `${isNegative ? '−' : ''}${displayVal}x`;

  return (
    <group>
      {isPureFraction ? (
        <GlassFractionalPawn
          color={color}
          isNegative={isNegative}
          fraction={absVal}
          denominator={denominator}
          shellGeometry={geometry}
        />
      ) : (
        <PawnMesh color={color} isNegative={isNegative} geometry={geometry} />
      )}
      {showLabel &&
        (fractionStr.includes('/') ? (
          <FractionText3D
            fraction={fractionStr}
            sign={isNegative ? '−' : ''}
            suffix="x"
            position={[0, 3.05, 0]}
            size={0.5}
            color={labelColor}
            outlineColor={labelOutline}
            outlineWidth={0.05}
          />
        ) : (
          <Text
            position={[0, 2.82, 0]}
            fontSize={0.82}
            color={labelColor}
            outlineWidth={0.08}
            outlineColor={labelOutline}
            fontWeight={900}
            anchorX="center"
            anchorY="middle"
          >
            {displayStr}
          </Text>
        ))}
    </group>
  );
};

const Cube: React.FC<{ color: string; value: number; geometry: THREE.ExtrudeGeometry }> = ({
  color,
  value,
  geometry,
}) => {
  const absVal = Math.abs(value);
  const fractionStr = toFraction(absVal);
  const isPureFraction = absVal > 0.005 && absVal < 0.995 && fractionStr.includes('/');
  const denominator = fractionStr.includes('/') ? parseInt(fractionStr.split('/')[1], 10) || 0 : 0;
  const sign = value >= 0 ? '' : '−';
  const finalDisplay = `${sign}${fractionStr}`;
  const boxSize = 1.38;
  const faceOffset = boxSize / 2 + 0.008;
  const borderColor = value >= 0 ? '#991b1b' : '#065f46';
  const fontSize =
    finalDisplay.length >= 5 ? 0.36 : finalDisplay.length >= 4 ? 0.44 : finalDisplay.length >= 3 ? 0.54 : 0.68;

  const faceConfigs: Array<{ pos: [number, number, number]; rot: [number, number, number] }> = [
    { pos: [0, boxSize / 2, faceOffset], rot: [0, 0, 0] },
    { pos: [0, boxSize / 2, -faceOffset], rot: [0, Math.PI, 0] },
    { pos: [faceOffset, boxSize / 2, 0], rot: [0, Math.PI / 2, 0] },
    { pos: [-faceOffset, boxSize / 2, 0], rot: [0, -Math.PI / 2, 0] },
    { pos: [0, boxSize + 0.008, 0], rot: [-Math.PI / 2, 0, 0] },
  ];

  const fillHeight = isPureFraction ? THREE.MathUtils.clamp(absVal, 0.08, 0.98) * (boxSize - 0.1) : boxSize;
  const gradCount = denominator >= 2 && denominator <= 8 ? denominator : 0;

  return (
    <group>
      {isPureFraction ? (
        <>
          {/* Solid inner fill proportional to fraction */}
          <mesh position={[0, fillHeight / 2 + 0.04, 0]} castShadow receiveShadow renderOrder={1}>
            <boxGeometry args={[boxSize - 0.14, fillHeight, boxSize - 0.14]} />
            <meshPhysicalMaterial color={color} roughness={0.22} metalness={0.08} clearcoat={0.7} />
          </mesh>
          {/* Bright meniscus trim line at exact fill level */}
          <mesh position={[0, fillHeight + 0.04, 0]} renderOrder={2}>
            <boxGeometry args={[boxSize - 0.08, 0.035, boxSize - 0.08]} />
            <meshStandardMaterial color={value >= 0 ? '#fca5a5' : '#6ee7b7'} roughness={0.25} />
          </mesh>
          {/* Thin denominator division lines around the glass cube */}
          {gradCount > 0 &&
            Array.from({ length: gradCount - 1 }, (_, i) => {
              const yTick = ((i + 1) / gradCount) * boxSize;
              return (
                <mesh key={i} position={[0, yTick, 0]} renderOrder={3}>
                  <boxGeometry args={[boxSize + 0.015, 0.016, boxSize + 0.015]} />
                  <meshStandardMaterial color={borderColor} transparent opacity={0.42} roughness={0.4} />
                </mesh>
              );
            })}
          {/* Translucent outer glass cube shell */}
          <mesh geometry={geometry} renderOrder={4}>
            <meshPhysicalMaterial
              color={value >= 0 ? '#fee2e2' : '#d1fae5'}
              transparent
              opacity={0.26}
              depthWrite={false}
              roughness={0.08}
              metalness={0.08}
              clearcoat={1.0}
              clearcoatRoughness={0.08}
            />
          </mesh>
        </>
      ) : (
        <mesh geometry={geometry} castShadow receiveShadow>
          <meshPhysicalMaterial
            color={color}
            roughness={0.22}
            metalness={0.08}
            clearcoat={0.78}
            clearcoatRoughness={0.18}
          />
        </mesh>
      )}

      {faceConfigs.map((fc, idx) => (
        <group key={idx} position={fc.pos} rotation={fc.rot}>
          {!isPureFraction && (
            <mesh>
              <planeGeometry args={[1.02, 1.02]} />
              <meshStandardMaterial
                color={borderColor}
                transparent
                opacity={0.24}
                roughness={0.4}
                polygonOffset
                polygonOffsetFactor={-1}
                polygonOffsetUnits={-1}
              />
            </mesh>
          )}
          {fractionStr.includes('/') ? (
            <FractionText3D
              fraction={fractionStr}
              sign={sign}
              position={[0, 0, 0.018]}
              size={0.42}
              color="#ffffff"
              outlineColor={borderColor}
              outlineWidth={0.032}
            />
          ) : (
            <Text
              position={[0, 0, 0.015]}
              fontSize={fontSize}
              color="#ffffff"
              anchorX="center"
              anchorY="middle"
              fontWeight={900}
              outlineWidth={0.03}
              outlineColor={borderColor}
            >
              {finalDisplay}
            </Text>
          )}
        </group>
      ))}
    </group>
  );
};

// --- ANIMATION COMPONENTS ---

interface SmoothItemProps {
  targetPosition: [number, number, number];
  children: React.ReactNode;
}

const SmoothItem: React.FC<SmoothItemProps> = ({ targetPosition, children }) => {
  const groupRef = useRef<THREE.Group>(null);
  const velocity = useRef(new THREE.Vector3(0, 0, 0));
  const currentPos = useRef(new THREE.Vector3(targetPosition[0], targetPosition[1] + 5.5, targetPosition[2]));

  useFrame((_, rawDelta) => {
    if (!groupRef.current) return;
    const delta = Math.min(rawDelta, 0.05);

    _targetVec.set(targetPosition[0], targetPosition[1], targetPosition[2]);
    _dispVec.subVectors(currentPos.current, _targetVec);

    const tension = 150;
    const damping = 15;
    _accelVec.copy(_dispVec).multiplyScalar(-tension);
    _velScaled.copy(velocity.current).multiplyScalar(damping);
    _accelVec.sub(_velScaled);

    velocity.current.addScaledVector(_accelVec, delta);
    currentPos.current.addScaledVector(velocity.current, delta);

    groupRef.current.position.set(currentPos.current.x, currentPos.current.y, currentPos.current.z);
    groupRef.current.rotation.z = THREE.MathUtils.clamp(-velocity.current.x * 0.04, -0.25, 0.25);
    groupRef.current.rotation.x = THREE.MathUtils.clamp(velocity.current.z * 0.04, -0.25, 0.25);
  });

  return <group ref={groupRef}>{children}</group>;
};

const ParticleSystem = ({ position, color }: { position: [number, number, number]; color: string }) => {
  const particles = useMemo(
    () =>
      new Array(18).fill(0).map(() => ({
        vel: new THREE.Vector3((Math.random() - 0.5) * 0.26, Math.random() * 0.22 + 0.04, (Math.random() - 0.5) * 0.26),
        offset: new THREE.Vector3(0, 0, 0),
        life: 1.0,
      })),
    []
  );

  const groupRef = useRef<THREE.Group>(null);

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05) * 60;
    if (groupRef.current) {
      groupRef.current.children.forEach((mesh, i) => {
        const p = particles[i];
        if (p.life > 0) {
          p.offset.addScaledVector(p.vel, dt * 0.55);
          p.life -= 0.025 * dt;
          mesh.position.copy(p.offset);
          const mat = (mesh as THREE.Mesh).material as THREE.MeshBasicMaterial;
          mat.opacity = Math.max(0, p.life);
          mesh.scale.setScalar(Math.max(0.01, p.life * 0.28));
        }
      });
    }
  });

  return (
    <group position={position} ref={groupRef}>
      {particles.map((_, i) => (
        <mesh key={i}>
          <octahedronGeometry args={[0.85, 0]} />
          <meshBasicMaterial color={color} transparent opacity={1} />
        </mesh>
      ))}
    </group>
  );
};

const AnimatedItemPair: React.FC<{
  pair: ZeroPair;
  start1: [number, number, number];
  start2: [number, number, number];
  pawnGeo: THREE.LatheGeometry;
  cubeGeo: THREE.ExtrudeGeometry;
}> = ({ pair, start1, start2, pawnGeo, cubeGeo }) => {
  const g1 = useRef<THREE.Group>(null);
  const g2 = useRef<THREE.Group>(null);
  const [exploded, setExploded] = useState(false);

  useLayoutEffect(() => {
    if (g1.current) g1.current.position.set(...start1);
    if (g2.current) g2.current.position.set(...start2);
  }, [start1, start2]);

  const midPoint = useMemo(() => {
    const v1 = new THREE.Vector3(...start1);
    const v2 = new THREE.Vector3(...start2);
    return v1.add(v2).multiplyScalar(0.5).add(new THREE.Vector3(0, 0.6, 0));
  }, [start1, start2]);

  useFrame(() => {
    if (!exploded && g1.current && g2.current) {
      g1.current.position.lerp(midPoint, 0.1);
      g2.current.position.lerp(midPoint, 0.1);
      if (g1.current.position.distanceTo(g2.current.position) < 0.25) {
        setExploded(true);
      }
    }
  });

  const isPerfectZero = Math.abs((pair.value1 || 1) + (pair.value2 || -1)) < 0.001;
  const showZero = pair.type === 'pawn' || isPerfectZero;

  const c1 = pair.type === 'pawn' ? '#2563EB' : pair.value1 && pair.value1 > 0 ? '#DC2626' : '#059669';
  const c2 = pair.type === 'pawn' ? '#F8FAFC' : pair.value2 && pair.value2 > 0 ? '#DC2626' : '#059669';
  const v1 = pair.value1 || 1;
  const v2 = pair.value2 || -1;

  if (exploded) {
    return (
      <group position={[midPoint.x, midPoint.y, midPoint.z]}>
        <ParticleSystem position={[0, 0, 0]} color="#f59e0b" />
        {showZero && (
          <Text
            position={[0, 1.1, 0]}
            fontSize={0.95}
            color="#d97706"
            outlineWidth={0.07}
            outlineColor="#ffffff"
            fontWeight={900}
          >
            0
          </Text>
        )}
      </group>
    );
  }

  return (
    <group>
      <group ref={g1}>
        {pair.type === 'pawn' ? <Pawn color={c1} value={v1} geometry={pawnGeo} /> : <Cube color={c1} value={v1} geometry={cubeGeo} />}
      </group>
      <group ref={g2}>
        {pair.type === 'pawn' ? <Pawn color={c2} value={v2} geometry={pawnGeo} /> : <Cube color={c2} value={v2} geometry={cubeGeo} />}
      </group>
    </group>
  );
};

// --- PRECISION LABORATORY BALANCE SCALE ---

interface BalanceAssets {
  beamGeo: THREE.ExtrudeGeometry;
  columnGeo: THREE.LatheGeometry;
  panGeo: THREE.LatheGeometry;
  lowerPlinthGeo: THREE.ExtrudeGeometry;
  upperPlinthGeo: THREE.ExtrudeGeometry;
  archSpreaderGeo: THREE.TubeGeometry;
  panTex: THREE.CanvasTexture;
  plinthTex: THREE.CanvasTexture;
  dialTex: THREE.CanvasTexture;
}

const BalanceScale: React.FC<{ impulseTrigger: number; assets: BalanceAssets }> = ({ impulseTrigger, assets }) => {
  const beamRef = useRef<THREE.Group>(null);
  const leftHangerRef = useRef<THREE.Group>(null);
  const rightHangerRef = useRef<THREE.Group>(null);
  const angleRef = useRef(0);
  const velRef = useRef(0);
  const lastTrigger = useRef(impulseTrigger);

  // Subtle physical micro-recoil when items change, always settling right back to 0°
  useEffect(() => {
    if (impulseTrigger !== lastTrigger.current) {
      const sign = impulseTrigger % 2 === 0 ? 1 : -1;
      velRef.current += sign * 0.24;
      lastTrigger.current = impulseTrigger;
    }
  }, [impulseTrigger]);

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const stiffness = 28;
    const damping = 4.6;
    const accel = -stiffness * angleRef.current - damping * velRef.current;
    velRef.current += accel * dt;
    angleRef.current = THREE.MathUtils.clamp(angleRef.current + velRef.current * dt, -0.045, 0.045);

    if (beamRef.current) beamRef.current.rotation.z = angleRef.current;
    if (leftHangerRef.current) leftHangerRef.current.rotation.z = -angleRef.current;
    if (rightHangerRef.current) rightHangerRef.current.rotation.z = -angleRef.current;
  });

  const spreaderHalf = SPREADER_WIDTH / 2;
  const rodBottomY = SPREADER_TO_PLATE_Y + 0.14;
  const rodLength = Math.abs(rodBottomY - -0.35);
  const rodCenterY = (-0.35 + rodBottomY) / 2;

  return (
    <group>
      {/* 1. STEPPED PEDESTAL BASE (Bottom strictly at GROUND_Y = -5.0) */}
      <group position={[0, GROUND_Y, 0]}>
        {/* Four turned brass leveling feet */}
        {[
          [-1.75, 0, -1.2],
          [1.75, 0, -1.2],
          [-1.75, 0, 1.2],
          [1.75, 0, 1.2],
        ].map(([fx, _, fz], idx) => (
          <group key={idx} position={[fx, 0, fz]}>
            <mesh position={[0, 0.07, 0]} castShadow receiveShadow>
              <cylinderGeometry args={[0.32, 0.36, 0.14, 24]} />
              <meshStandardMaterial color="#b45309" metalness={0.85} roughness={0.28} />
            </mesh>
            <mesh position={[0, 0.19, 0]} castShadow>
              <cylinderGeometry args={[0.24, 0.28, 0.12, 24]} />
              <meshStandardMaterial color="#d97706" metalness={0.88} roughness={0.22} />
            </mesh>
          </group>
        ))}

        {/* Lower beveled dark slate plinth */}
        <mesh geometry={assets.lowerPlinthGeo} position={[0, 0.25, 0]} castShadow receiveShadow>
          <meshStandardMaterial map={assets.plinthTex} color="#334155" roughness={0.48} metalness={0.25} />
        </mesh>

        {/* Brass accent trim belt */}
        <mesh position={[0, 0.56, 0]} castShadow>
          <boxGeometry args={[4.56, 0.08, 3.36]} />
          <meshStandardMaterial color="#d4a017" metalness={0.88} roughness={0.22} />
        </mesh>

        {/* Upper plinth tier */}
        <mesh geometry={assets.upperPlinthGeo} position={[0, 0.8, 0]} castShadow receiveShadow>
          <meshStandardMaterial color="#1e293b" roughness={0.38} metalness={0.45} />
        </mesh>

        {/* Front brass nameplate */}
        <group position={[0, 0.56, 1.71]}>
          <mesh>
            <boxGeometry args={[1.45, 0.34, 0.04]} />
            <meshStandardMaterial color="#d4a017" metalness={0.86} roughness={0.22} />
          </mesh>
          <mesh position={[0, 0, 0.024]}>
            <planeGeometry args={[1.32, 0.24]} />
            <meshStandardMaterial color="#0f172a" roughness={0.4} metalness={0.2} />
          </mesh>
          <Text position={[0, 0, 0.032]} fontSize={0.14} color="#f59e0b" fontWeight={800} anchorX="center" anchorY="middle">
            EQUILIBRIO
          </Text>
        </group>

        {/* 2. TURNED CENTER COLUMN */}
        <mesh geometry={assets.columnGeo} position={[0, 1.18, 0]} castShadow receiveShadow>
          <meshStandardMaterial color="#273449" roughness={0.38} metalness={0.62} />
        </mesh>

        {/* Brass column accent collars */}
        {[
          { y: 1.38, r: 1.14, tube: 0.065 },
          { y: 2.02, r: 0.88, tube: 0.055 },
          { y: 5.23, r: 0.63, tube: 0.055 },
          { y: 7.9, r: 0.68, tube: 0.055 },
        ].map((ring, idx) => (
          <mesh key={idx} position={[0, ring.y, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <torusGeometry args={[ring.r, ring.tube, 14, 36]} />
            <meshStandardMaterial color="#d4a017" metalness={0.9} roughness={0.2} />
          </mesh>
        ))}

        {/* Graduated Equilibrium Dial Arc on upper front column */}
        <group position={[0, 6.72, 0.56]}>
          <mesh>
            <boxGeometry args={[2.16, 0.72, 0.14]} />
            <meshStandardMaterial color="#b45309" metalness={0.86} roughness={0.24} />
          </mesh>
          <mesh position={[0, 0, 0.075]}>
            <planeGeometry args={[2.0, 0.58]} />
            <meshStandardMaterial map={assets.dialTex} roughness={0.3} metalness={0.05} />
          </mesh>
        </group>
      </group>

      {/* 3. FULCRUM BRACKET & KNIFE-EDGE PIVOT */}
      <group position={[0, PIVOT_WORLD_Y, 0]}>
        {/* Brass twin yoke plates cradling the beam */}
        {[-0.4, 0.4].map((zOff, idx) => (
          <mesh key={idx} position={[0, -0.22, zOff]} castShadow>
            <boxGeometry args={[0.92, 0.96, 0.12]} />
            <meshStandardMaterial color="#c99614" metalness={0.9} roughness={0.2} />
          </mesh>
        ))}
        {/* Main horizontal fulcrum axle */}
        <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.26, 0.26, 1.08, 32]} />
          <meshStandardMaterial color="#e5b832" metalness={0.92} roughness={0.16} />
        </mesh>
        {/* Front & back decorative cap nuts */}
        {[-0.56, 0.56].map((zCap, idx) => (
          <mesh key={idx} position={[0, 0, zCap]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.32, 0.32, 0.08, 6]} />
            <meshStandardMaterial color="#92400e" metalness={0.85} roughness={0.26} />
          </mesh>
        ))}
      </group>

      {/* 4. ROTATING BEAM ASSEMBLY */}
      <group ref={beamRef} position={[0, PIVOT_WORLD_Y, 0]}>
        {/* Sculpted beveled arch beam */}
        <mesh geometry={assets.beamGeo} castShadow receiveShadow>
          <meshStandardMaterial color="#475569" roughness={0.32} metalness={0.78} />
        </mesh>

        {/* Top polished brass crest bar */}
        <mesh position={[0, 0.44, 0]} castShadow>
          <boxGeometry args={[ARM_LENGTH * 1.9, 0.09, 0.18]} />
          <meshStandardMaterial color="#d4a017" metalness={0.9} roughness={0.18} />
        </mesh>

        {/* Central brass pointer needle descending directly over equilibrium dial */}
        <group position={[0, -0.1, 0.72]}>
          <mesh position={[0, -0.82, 0]} rotation={[Math.PI, 0, 0]} castShadow>
            <coneGeometry args={[0.08, 1.64, 16]} />
            <meshStandardMaterial color="#f59e0b" metalness={0.9} roughness={0.18} />
          </mesh>
          <mesh position={[0, -1.66, 0]} castShadow>
            <octahedronGeometry args={[0.09, 0]} />
            <meshStandardMaterial color="#059669" metalness={0.35} roughness={0.25} />
          </mesh>
        </group>

        {/* Top center finial */}
        <mesh position={[0, 0.92, 0]} castShadow>
          <sphereGeometry args={[0.24, 24, 24]} />
          <meshStandardMaterial color="#eab308" metalness={0.92} roughness={0.15} />
        </mesh>

        {/* Wingtip adjustment thumbscrews */}
        {[-1, 1].map((dir) => (
          <group key={`knob-${dir}`} position={[dir * (ARM_LENGTH + 0.92), 0.02, 0]}>
            <mesh rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.08, 0.08, 0.45, 16]} />
              <meshStandardMaterial color="#d4a017" metalness={0.9} roughness={0.22} />
            </mesh>
            <mesh position={[dir * 0.25, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
              <cylinderGeometry args={[0.22, 0.22, 0.16, 20]} />
              <meshStandardMaterial color="#b45309" metalness={0.86} roughness={0.28} />
            </mesh>
          </group>
        ))}

        {/* LEFT & RIGHT SELF-LEVELING HANGERS + WEIGHING PANS */}
        {[-1, 1].map((dir, i) => (
          <group key={i} position={[dir * ARM_LENGTH, 0, 0]}>
            {/* Beam tip clevis pin */}
            <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
              <cylinderGeometry args={[0.16, 0.16, 0.68, 24]} />
              <meshStandardMaterial color="#e5b832" metalness={0.92} roughness={0.18} />
            </mesh>

            {/* Counter-rotated hanger assembly so pans always stay level */}
            <group ref={i === 0 ? leftHangerRef : rightHangerRef}>
              {/* Vertical suspension stem */}
              <mesh position={[0, BEAM_TO_SPREADER_Y / 2 + 0.12, 0]} castShadow>
                <cylinderGeometry args={[0.11, 0.13, Math.abs(BEAM_TO_SPREADER_Y) + 0.06, 20]} />
                <meshStandardMaterial color="#94a3b8" metalness={0.88} roughness={0.22} />
              </mesh>

              {/* Arched Yoke Spreader Bar */}
              <group position={[0, BEAM_TO_SPREADER_Y, 0]}>
                {/* Center brass hub */}
                <mesh position={[0, 0.22, 0]} castShadow>
                  <sphereGeometry args={[0.22, 20, 20]} />
                  <meshStandardMaterial color="#d4a017" metalness={0.9} roughness={0.2} />
                </mesh>
                <mesh geometry={assets.archSpreaderGeo} castShadow>
                  <meshStandardMaterial color="#475569" metalness={0.82} roughness={0.28} />
                </mesh>

                {/* Left & Right end caps and unobstructed outer tension rods */}
                {[-1, 1].map((side) => (
                  <group key={side} position={[side * spreaderHalf, 0, 0]}>
                    <mesh position={[0, -0.35, 0]} castShadow>
                      <sphereGeometry args={[0.17, 16, 16]} />
                      <meshStandardMaterial color="#d4a017" metalness={0.9} roughness={0.2} />
                    </mesh>
                    {/* Main outer rod */}
                    <mesh position={[0, rodCenterY, 0]} castShadow>
                      <cylinderGeometry args={[0.055, 0.055, rodLength, 14]} />
                      <meshStandardMaterial color="#cbd5e1" metalness={0.9} roughness={0.2} />
                    </mesh>
                    {/* Lower brass trunnion ring attaching to pan rim */}
                    <mesh position={[0, SPREADER_TO_PLATE_Y + 0.13, 0]} castShadow>
                      <boxGeometry args={[0.26, 0.18, 0.34]} />
                      <meshStandardMaterial color="#d4a017" metalness={0.88} roughness={0.22} />
                    </mesh>
                  </group>
                ))}

                {/* DISHED METALLIC / CERAMIC WEIGHING PAN (Top flat resting plane at y = 0) */}
                <group position={[0, SPREADER_TO_PLATE_Y, 0]}>
                  <mesh geometry={assets.panGeo} receiveShadow castShadow>
                    <meshStandardMaterial map={assets.panTex} color="#f1f5f9" roughness={0.34} metalness={0.35} />
                  </mesh>
                  {/* Polished brass outer rim bezel */}
                  <mesh position={[0, 0.16, 0]} rotation={[Math.PI / 2, 0, 0]}>
                    <torusGeometry args={[PLATE_RADIUS + 0.16, 0.075, 16, 64]} />
                    <meshStandardMaterial color="#d4a017" metalness={0.9} roughness={0.18} />
                  </mesh>
                  {/* Subtle underside pan reinforcement dome */}
                  <mesh position={[0, -0.34, 0]}>
                    <cylinderGeometry args={[1.65, 0.72, 0.22, 32]} />
                    <meshStandardMaterial color="#475569" metalness={0.78} roughness={0.32} />
                  </mesh>
                </group>
              </group>
            </group>
          </group>
        ))}
      </group>
    </group>
  );
};

// --- ITEMS RENDERER ---

const ItemsRenderer = ({
  items,
  side,
  activePairs,
  pawnGeo,
  cubeGeo,
  isDark = false,
}: {
  items: EquationItem[];
  side: 'left' | 'right';
  activePairs: ZeroPair[];
  pawnGeo: THREE.LatheGeometry;
  cubeGeo: THREE.ExtrudeGeometry;
  isDark?: boolean;
}) => {
  const safePairs = activePairs || [];
  const animatingIds = new Set(safePairs.flatMap((p) => [p.id1, p.id2]));
  const direction = side === 'left' ? -1 : 1;

  // Classroom-friendly tiered staging:
  // - Shorter cubes ALWAYS sit in the FRONT row (z > 0) so every number faces the camera cleanly.
  // - Taller pawns ALWAYS sit in the BACK row (z < 0) so they never hide any cube.
  // - Multiple items in a row spread evenly left-to-right; overflow wraps into staggered rows.
  const { posMap, finalScale } = useMemo(() => {
    const map = new Map<string, [number, number, number]>();
    if (!items || items.length === 0) return { posMap: map, finalScale: 1 };

    const pawns = items.filter((i) => i.type === 'pawn');
    const cubes = items.filter((i) => i.type === 'cube');

    const hasPawns = pawns.length > 0;
    const hasCubes = cubes.length > 0;
    const safePanRadius = PLATE_RADIUS - 0.65; // keep pieces comfortably inside brass rim

    const placeRow = (
      rowItems: EquationItem[],
      z: number,
      spacing: number,
      xStagger: number = 0
    ) => {
      const n = rowItems.length;
      if (n === 0) return;
      const totalWidth = (n - 1) * spacing;
      rowItems.forEach((item, idx) => {
        const x = -totalWidth / 2 + idx * spacing + xStagger;
        map.set(item.id, [x, 0, z]);
      });
    };

    // --- PLACE CUBES (FRONT) ---
    if (hasCubes) {
      const cubeSpacing = 1.78;
      if (cubes.length <= 4) {
        const z = hasPawns ? 1.28 : 0.2;
        placeRow(cubes, z, cubeSpacing);
      } else {
        const frontCount = Math.ceil(cubes.length / 2);
        const frontCubes = cubes.slice(0, frontCount);
        const backCubes = cubes.slice(frontCount);
        const frontZ = hasPawns ? 1.95 : 1.0;
        const backZ = hasPawns ? 0.35 : -0.75;
        placeRow(frontCubes, frontZ, 1.66);
        // Slight stagger if same count so rear numbers peek cleanly between front cubes
        const stagger = backCubes.length === frontCubes.length ? 0.38 : 0;
        placeRow(backCubes, backZ, 1.66, stagger);
      }
    }

    // --- PLACE PAWNS (BACK) ---
    if (hasPawns) {
      const pawnSpacing = 1.56;
      if (pawns.length <= 5) {
        const z = hasCubes ? -1.18 : 0.0;
        placeRow(pawns, z, pawnSpacing);
      } else {
        const frontCount = Math.ceil(pawns.length / 2);
        const frontPawns = pawns.slice(0, frontCount);
        const backPawns = pawns.slice(frontCount);
        const frontZ = hasCubes ? -0.95 : 0.65;
        const backZ = hasCubes ? -2.28 : -0.95;
        placeRow(frontPawns, frontZ, 1.48);
        const stagger = backPawns.length === frontPawns.length ? 0.35 : 0;
        placeRow(backPawns, backZ, 1.48, stagger);
      }
    }

    // Compute exact bounding radius so autoScale ONLY shrinks when genuinely needed
    let maxR = 0;
    items.forEach((item) => {
      const pos = map.get(item.id);
      if (!pos) return;
      const halfFootprint = item.type === 'cube' ? 0.85 : 0.62;
      const dist = Math.hypot(pos[0], pos[2]) + halfFootprint;
      if (dist > maxR) maxR = dist;
    });

    const computedScale = maxR > safePanRadius ? safePanRadius / maxR : 1;
    return {
      posMap: map,
      finalScale: Math.max(0.62, Math.min(1, computedScale)),
    };
  }, [items]);

  if (!items) return null;

  const getCoords = (item: EquationItem): [number, number, number] =>
    posMap.get(item.id) || [0, 0, 0];

  return (
    <group position={[direction * ARM_LENGTH, PIVOT_WORLD_Y + TOTAL_PLATE_Y, 0]}>
      <group scale={[finalScale, finalScale, finalScale]}>
        {items.map((item) => {
          if (animatingIds.has(item.id)) return null;

          const [x, y, z] = getCoords(item);
          const color =
            item.type === 'pawn'
              ? item.value > 0
                ? '#2563EB'
                : '#F8FAFC'
              : item.value > 0
              ? '#DC2626'
              : '#059669';

          return (
            <SmoothItem key={item.id} targetPosition={[x, y, z]}>
              {item.type === 'pawn' ? (
                <Pawn color={color} value={item.value} geometry={pawnGeo} isDark={isDark} />
              ) : (
                <Cube color={color} value={item.value} geometry={cubeGeo} />
              )}
            </SmoothItem>
          );
        })}

        {items.map((item) => {
          const pair = safePairs.find((p) => p.id1 === item.id);
          if (pair) {
            const item2 = items.find((i) => i.id === pair.id2);
            if (item2) {
              return (
                <AnimatedItemPair
                  key={`anim-${pair.id1}-${pair.id2}`}
                  pair={pair}
                  start1={getCoords(item)}
                  start2={getCoords(item2)}
                  pawnGeo={pawnGeo}
                  cubeGeo={cubeGeo}
                />
              );
            }
          }
          return null;
        })}
      </group>
    </group>
  );
};

// --- MAIN SCENE COMPONENT ---

interface SceneProps {
  leftItems: EquationItem[];
  rightItems: EquationItem[];
  xValue: number;
  viewMode: '3d' | '2d';
  activePairs: ZeroPair[];
  hintMessage?: string;
  isDividing?: boolean;
  isDark?: boolean;
  onMoveItem: any;
}

export const Scene3D: React.FC<SceneProps> = ({ leftItems, rightItems, activePairs, hintMessage, isDark = false }) => {
  const [isMobile, setIsMobile] = useState(() => (typeof window !== 'undefined' ? window.innerWidth < 768 : false));
  const [contextLost, setContextLost] = useState(false);

  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  const safeLeft = leftItems || [];
  const safeRight = rightItems || [];
  const safePairs = activePairs || [];

  // Shared procedural geometries & textures (created once, disposed on unmount)
  const resources = useMemo(() => {
    const pawnGeo = buildPawnGeometry();
    const cubeGeo = buildRoundedCubeGeometry(1.38);
    const beamGeo = buildTaperedBeamGeometry(ARM_LENGTH);
    const columnGeo = buildColumnGeometry(PIVOT_WORLD_Y - (GROUND_Y + 1.18));
    const panGeo = buildPanGeometry(PLATE_RADIUS);
    const lowerPlinthGeo = buildRoundedPlinthGeometry(4.4, 3.2, 0.55, 0.3);
    const upperPlinthGeo = buildRoundedPlinthGeometry(3.4, 2.35, 0.38, 0.26);
    const archSpreaderGeo = buildArchSpreaderGeometry(SPREADER_WIDTH);
    const panTex = createBrushedPanTexture();
    const plinthTex = createPlinthTexture();
    const dialTex = createDialTexture();

    return {
      pawnGeo,
      cubeGeo,
      assets: {
        beamGeo,
        columnGeo,
        panGeo,
        lowerPlinthGeo,
        upperPlinthGeo,
        archSpreaderGeo,
        panTex,
        plinthTex,
        dialTex,
      },
    };
  }, []);

  useEffect(() => {
    return () => {
      resources.pawnGeo.dispose();
      resources.cubeGeo.dispose();
      resources.assets.beamGeo.dispose();
      resources.assets.columnGeo.dispose();
      resources.assets.panGeo.dispose();
      resources.assets.lowerPlinthGeo.dispose();
      resources.assets.upperPlinthGeo.dispose();
      resources.assets.archSpreaderGeo.dispose();
      resources.assets.panTex.dispose();
      resources.assets.plinthTex.dispose();
      resources.assets.dialTex.dispose();
    };
  }, [resources]);

  const impulseTrigger = safeLeft.length + safeRight.length + safePairs.length * 3;

  if (contextLost) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-[#eaf1f8] text-slate-600 text-sm font-medium p-6 text-center">
        La vista 3D se interrumpió temporalmente. Recarga la página para restaurar la balanza.
      </div>
    );
  }

  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      camera={{ position: isMobile ? [0, 5.2, 40] : [0, 5.6, 35], fov: 33 }}
      gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.08 }}
      onCreated={({ gl }) => {
        const handleLost = (e: Event) => {
          e.preventDefault();
          setContextLost(true);
        };
        const handleRestored = () => setContextLost(false);
        gl.domElement.addEventListener('webglcontextlost', handleLost, false);
        gl.domElement.addEventListener('webglcontextrestored', handleRestored, false);
      }}
    >
      <color attach="background" args={[isDark ? '#0f172a' : '#e8eff6']} />
      <fog attach="fog" args={[isDark ? '#0f172a' : '#e8eff6', 38, 86]} />

      {/* Balanced 3-point warm/cool studio lighting rig */}
      <hemisphereLight args={[isDark ? '#dbeafe' : '#f0f7ff', isDark ? '#1e293b' : '#cbd5e1', isDark ? 0.98 : 0.85]} />
      <directionalLight
        position={[11, 18, 13]}
        intensity={isDark ? 1.85 : 1.65}
        color="#fff6e6"
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-left={-18}
        shadow-camera-right={18}
        shadow-camera-top={16}
        shadow-camera-bottom={-14}
        shadow-camera-near={2}
        shadow-camera-far={55}
        shadow-bias={-0.0005}
        shadow-normalBias={0.03}
      />
      <directionalLight position={[-12, 9, -8]} intensity={0.65} color="#bfdbfe" />
      <directionalLight position={[0, 8, -16]} intensity={0.45} color="#ffffff" />

      {/* Zero-network procedural studio environment for rich metallic reflections */}
      <Environment resolution={256} frames={1}>
        <Lightformer form="rect" intensity={2.2} color="#fff7ed" position={[0, 10, 6]} rotation={[Math.PI / 3, 0, 0]} scale={[20, 8, 1]} />
        <Lightformer form="rect" intensity={1.4} color="#dbeafe" position={[-10, 4, 2]} rotation={[0, Math.PI / 2, 0]} scale={[14, 10, 1]} />
        <Lightformer form="rect" intensity={1.6} color="#fef3c7" position={[10, 5, 4]} rotation={[0, -Math.PI / 2, 0]} scale={[14, 10, 1]} />
        <Lightformer form="ring" intensity={0.8} color="#f1f5f9" position={[0, 4, -10]} scale={10} />
      </Environment>

      {/* Studio floor plane */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, GROUND_Y, 0]} receiveShadow>
        <circleGeometry args={[65, 64]} />
        <meshStandardMaterial color={isDark ? '#1e293b' : '#dde6ef'} roughness={0.88} metalness={isDark ? 0.12 : 0.02} />
      </mesh>
      <ContactShadows
        position={[0, GROUND_Y + 0.01, 0]}
        opacity={isDark ? 0.62 : 0.42}
        scale={36}
        blur={2.4}
        far={12}
        color={isDark ? '#020617' : '#1e293b'}
      />

      {hintMessage && (
        <Html position={[0, 6.2, 0]} center>
          <div className="bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 px-4 py-2 rounded-xl shadow-xl border border-slate-700 dark:border-slate-300 font-semibold whitespace-nowrap text-sm sm:text-base flex items-center gap-1">
            <RichMathText text={hintMessage} />
          </div>
        </Html>
      )}

      {/* Hero Laboratory Balance Scale */}
      <BalanceScale impulseTrigger={impulseTrigger} assets={resources.assets} />

      {/* Left & Right Pan Pieces */}
      <ItemsRenderer
        items={safeLeft}
        side="left"
        activePairs={safePairs.filter((p) => p.side === 'left')}
        pawnGeo={resources.pawnGeo}
        cubeGeo={resources.cubeGeo}
        isDark={isDark}
      />
      <ItemsRenderer
        items={safeRight}
        side="right"
        activePairs={safePairs.filter((p) => p.side === 'right')}
        pawnGeo={resources.pawnGeo}
        cubeGeo={resources.cubeGeo}
        isDark={isDark}
      />

      <OrbitControls
        makeDefault
        target={ORBIT_TARGET}
        maxPolarAngle={Math.PI / 2.08}
        minPolarAngle={0.28}
        minDistance={18}
        maxDistance={62}
        enableRotate
        enableZoom
        enablePan={false}
        enableDamping
        dampingFactor={0.07}
      />
    </Canvas>
  );
};
