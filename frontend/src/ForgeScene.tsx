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
      color: '#d2a16e',
      size: 0.13,
    },
    {
      position: [1.24, -0.44, -0.08] as [number, number, number],
      color: '#a9bd9d',
      size: 0.1,
    },
    {
      position: [0.48, 1.22, -0.32] as [number, number, number],
      color: '#d5c6ac',
      size: 0.085,
    },
    {
      position: [-0.72, -1.08, 0.16] as [number, number, number],
      color: '#9eacbd',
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
          <meshBasicMaterial color="#a9b7a0" transparent opacity={0.56} />
        </mesh>
        <mesh rotation={[Math.PI / 2.5, 0.5, 0.2]}>
          <torusGeometry args={[1.2, 0.008, 8, 160]} />
          <meshBasicMaterial color="#d4a879" transparent opacity={0.52} />
        </mesh>
        <mesh rotation={[0.32, 0.78, 0.18]}>
          <torusGeometry args={[0.97, 0.006, 8, 144]} />
          <meshBasicMaterial color="#bfc9b4" transparent opacity={0.45} />
        </mesh>
        <mesh>
          <icosahedronGeometry args={[0.82, 1]} />
          <meshStandardMaterial
            color="#c99568"
            roughness={0.42}
            metalness={0.3}
            emissive="#3c2012"
            emissiveIntensity={0.22}
            transparent
            opacity={0.78}
            wireframe
          />
        </mesh>
        <mesh scale={0.56} rotation={[0.16, 0.22, 0.1]}>
          <dodecahedronGeometry args={[0.82, 0]} />
          <meshStandardMaterial
            color="#d5ad82"
            roughness={0.3}
            metalness={0.28}
            emissive="#593b23"
            emissiveIntensity={0.42}
          />
        </mesh>
        <mesh scale={0.94} rotation={[0.1, 0.4, 0.28]}>
          <octahedronGeometry args={[0.82, 0]} />
          <meshBasicMaterial color="#e9d6b6" transparent opacity={0.15} wireframe />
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
      <pointLight color="#f0bb84" intensity={4} distance={5.5} position={[1, 1.4, 2]} />
      <pointLight
        color="#9db496"
        intensity={2}
        distance={4.5}
        position={[-1.8, -0.8, -1.5]}
      />
      <ambientLight intensity={1.05} />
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
