import { useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import type { Group, Mesh, Points } from 'three';

function ForgeCore({ active }: { active: boolean }) {
  const sculpture = useRef<Group>(null);
  const ring = useRef<Mesh>(null);
  const fragments = useRef<Group>(null);
  const particles = useRef<Points>(null);
  const positions = useMemo(() => {
    const values = new Float32Array(260 * 3);
    for (let i = 0; i < 260; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const radius = 1.9 + Math.random() * 1.15;
      values[i * 3] = Math.cos(angle) * radius;
      values[i * 3 + 1] = (Math.random() - 0.5) * 4.2;
      values[i * 3 + 2] = Math.sin(angle) * radius;
    }
    return values;
  }, []);

  useFrame(({ clock, pointer }, delta) => {
    if (!active) return;
    if (sculpture.current) {
      sculpture.current.rotation.y += delta * 0.12;
      sculpture.current.rotation.x += delta * 0.045;
      sculpture.current.rotation.y +=
        (pointer.x * 0.24 - sculpture.current.rotation.y) * delta * 0.45;
      sculpture.current.rotation.x +=
        (-pointer.y * 0.16 - sculpture.current.rotation.x) * delta * 0.45;
    }
    if (ring.current) ring.current.rotation.z += delta * 0.12;
    if (fragments.current) {
      fragments.current.rotation.y = clock.elapsedTime * 0.16;
      fragments.current.rotation.x = Math.sin(clock.elapsedTime * 0.32) * 0.08;
    }
    if (particles.current) particles.current.rotation.y = clock.elapsedTime * 0.018;
  });

  const taskFragments = [
    {
      position: [-1.28, 0.36, 0.24] as [number, number, number],
      color: '#f05cd7',
      size: 0.13,
    },
    {
      position: [1.24, -0.44, -0.08] as [number, number, number],
      color: '#8299ff',
      size: 0.1,
    },
    {
      position: [0.48, 1.22, -0.32] as [number, number, number],
      color: '#b8a4ff',
      size: 0.085,
    },
    {
      position: [-0.72, -1.08, 0.16] as [number, number, number],
      color: '#ac76e8',
      size: 0.105,
    },
  ];

  return (
    <group>
      <points ref={particles}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[positions, 3]} />
        </bufferGeometry>
        <pointsMaterial
          color="#d8b58c"
          size={0.012}
          transparent
          opacity={0.58}
          sizeAttenuation
        />
      </points>
      <group ref={sculpture} rotation={[0.16, 0, -0.12]}>
        <mesh ref={ring} rotation={[0.34, 0.5, -0.14]}>
          <torusGeometry args={[1.55, 0.008, 8, 180]} />
          <meshBasicMaterial color="#a99dff" transparent opacity={0.72} />
        </mesh>
        <mesh rotation={[Math.PI / 2.5, 0.5, 0.2]}>
          <torusGeometry args={[1.2, 0.008, 8, 160]} />
          <meshBasicMaterial color="#ed76d4" transparent opacity={0.68} />
        </mesh>
        <mesh rotation={[0.32, 0.78, 0.18]}>
          <torusGeometry args={[0.97, 0.006, 8, 144]} />
          <meshBasicMaterial color="#c1adff" transparent opacity={0.56} />
        </mesh>
        <mesh>
          <icosahedronGeometry args={[0.82, 1]} />
          <meshBasicMaterial color="#d0bcff" transparent opacity={0.3} wireframe />
        </mesh>
        <mesh scale={0.56} rotation={[0.16, 0.22, 0.1]}>
          <icosahedronGeometry args={[0.82, 2]} />
          <meshPhysicalMaterial
            color="#d7c9ff"
            roughness={0.16}
            metalness={0.46}
            clearcoat={1}
            clearcoatRoughness={0.12}
            emissive="#7b35ba"
            emissiveIntensity={0.38}
          />
        </mesh>
        <mesh scale={0.94} rotation={[0.1, 0.4, 0.28]}>
          <octahedronGeometry args={[0.82, 0]} />
          <meshBasicMaterial color="#f2d8ff" transparent opacity={0.24} wireframe />
        </mesh>
      </group>
      <group ref={fragments}>
        {taskFragments.map(({ position, color, size }, index) => (
          <group key={color} position={position}>
            <mesh rotation={[0.3 * index, 0.5, 0.2]}>
              <octahedronGeometry args={[size, 0]} />
              <meshStandardMaterial color={color} roughness={0.3} metalness={0.8} />
            </mesh>
            <mesh position={[0, -size * 1.65, 0]}>
              <sphereGeometry args={[0.018, 8, 8]} />
              <meshBasicMaterial color={color} />
            </mesh>
          </group>
        ))}
      </group>
      <pointLight color="#ee76d4" intensity={4.8} distance={5.5} position={[1, 1.4, 2]} />
      <pointLight
        color="#8299ff"
        intensity={2.8}
        distance={4.5}
        position={[-1.8, -0.8, -1.5]}
      />
      <pointLight color="#a65de0" intensity={2.4} distance={5} position={[0, -1.6, 1]} />
      <ambientLight intensity={0.9} />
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
      onCreated={({ gl }) => {
        gl.setClearColor(0x000000, 0);
        gl.info.autoReset = true;
      }}
    >
      <ForgeCore active={active} />
    </Canvas>
  );
}
