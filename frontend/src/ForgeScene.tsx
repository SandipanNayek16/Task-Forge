import { useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import type { Mesh } from 'three';

function ForgeCore({ active }: { active: boolean }) {
  const core = useRef<Mesh>(null);
  const ring = useRef<Mesh>(null);
  useFrame((_, delta) => {
    if (!active) return;
    if (core.current) {
      core.current.rotation.y += delta * 0.18;
      core.current.rotation.x += delta * 0.08;
    }
    if (ring.current) ring.current.rotation.z += delta * 0.12;
  });
  return (
    <group rotation={[0.18, 0, -0.16]}>
      <mesh ref={ring}>
        <torusGeometry args={[1.52, 0.008, 8, 180]} />
        <meshBasicMaterial color="#a9b7a0" transparent opacity={0.48} />
      </mesh>
      <mesh rotation={[Math.PI / 2.5, 0.5, 0.2]}>
        <torusGeometry args={[1.19, 0.006, 8, 160]} />
        <meshBasicMaterial color="#d4a879" transparent opacity={0.42} />
      </mesh>
      <mesh ref={core}>
        <icosahedronGeometry args={[0.82, 1]} />
        <meshStandardMaterial
          color="#c58c59"
          roughness={0.3}
          metalness={0.78}
          wireframe
        />
      </mesh>
      <mesh scale={0.47}>
        <icosahedronGeometry args={[0.82, 1]} />
        <meshStandardMaterial color="#eee5d9" roughness={0.24} metalness={0.72} />
      </mesh>
      <pointLight color="#d6a475" intensity={3.2} distance={5} position={[1, 1.4, 2]} />
      <ambientLight intensity={0.7} />
    </group>
  );
}

export default function ForgeScene({ active = true }: { active?: boolean }) {
  return (
    <Canvas
      aria-hidden="true"
      camera={{ position: [0, 0, 4.6], fov: 42 }}
      dpr={[1, 1.35]}
      frameloop={active ? 'always' : 'demand'}
      gl={{ alpha: true, antialias: true, powerPreference: 'low-power' }}
      fallback={null}
    >
      <ForgeCore active={active} />
    </Canvas>
  );
}
