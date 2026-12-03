import { useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import type { Group, Points } from 'three';

const orbitingObjects = [
  { radius: 2.02, speed: 0.17, size: 0.17, color: '#f5a66b', shape: 'octahedron' },
  { radius: 2.3, speed: -0.11, size: 0.12, color: '#8c9cff', shape: 'dodecahedron' },
  { radius: 1.83, speed: 0.23, size: 0.095, color: '#e78ddd', shape: 'icosahedron' },
  { radius: 2.45, speed: -0.08, size: 0.1, color: '#8ee4db', shape: 'octahedron' },
] as const;

function CrystalCore({ active }: { active: boolean }) {
  const sculpture = useRef<Group>(null);
  const cage = useRef<Group>(null);

  useFrame(({ clock, pointer }, delta) => {
    if (!active) return;
    const elapsed = Math.min(delta, 0.04);
    if (sculpture.current) {
      sculpture.current.rotation.y += elapsed * 0.16;
      sculpture.current.rotation.x += elapsed * 0.055;
      sculpture.current.rotation.y +=
        (pointer.x * 0.36 - sculpture.current.rotation.y) * elapsed * 0.62;
      sculpture.current.rotation.x +=
        (-pointer.y * 0.24 - sculpture.current.rotation.x) * elapsed * 0.62;
      sculpture.current.position.y = Math.sin(clock.elapsedTime * 0.7) * 0.08;
    }
    if (cage.current) {
      cage.current.rotation.y -= elapsed * 0.075;
      cage.current.rotation.x = Math.sin(clock.elapsedTime * 0.35) * 0.12;
    }
  });

  return (
    <group>
      <group ref={cage}>
        <mesh rotation={[0.26, 0.42, -0.18]}>
          <icosahedronGeometry args={[1.48, 1]} />
          <meshBasicMaterial color="#c3a8ff" wireframe transparent opacity={0.18} />
        </mesh>
        <mesh rotation={[-0.38, 0.2, 0.44]}>
          <octahedronGeometry args={[1.62, 0]} />
          <meshBasicMaterial color="#f6a4e9" wireframe transparent opacity={0.2} />
        </mesh>
      </group>

      <group ref={sculpture} rotation={[0.12, 0.18, -0.08]} scale={1.16}>
        <mesh>
          <dodecahedronGeometry args={[0.96, 0]} />
          <meshPhysicalMaterial
            color="#b08aff"
            emissive="#6835b8"
            emissiveIntensity={0.3}
            roughness={0.1}
            metalness={0.32}
            clearcoat={1}
            clearcoatRoughness={0.06}
            iridescence={1}
            iridescenceIOR={1.6}
            iridescenceThicknessRange={[220, 620]}
            flatShading
          />
        </mesh>
        <mesh scale={0.7} rotation={[0.38, -0.22, 0.16]}>
          <icosahedronGeometry args={[0.96, 1]} />
          <meshPhysicalMaterial
            color="#f3dfff"
            emissive="#a343ce"
            emissiveIntensity={0.26}
            roughness={0.1}
            metalness={0.48}
            clearcoat={1}
            clearcoatRoughness={0.04}
            transmission={0.2}
            thickness={1.4}
            flatShading
          />
        </mesh>
        <mesh scale={1.025} rotation={[-0.16, 0.28, 0.48]}>
          <dodecahedronGeometry args={[0.96, 0]} />
          <meshBasicMaterial color="#fff1ff" wireframe transparent opacity={0.4} />
        </mesh>
        <mesh rotation={[0.34, 0.54, -0.16]}>
          <torusGeometry args={[1.15, 0.012, 8, 180]} />
          <meshBasicMaterial color="#a8d8ff" transparent opacity={0.68} />
        </mesh>
      </group>
    </group>
  );
}

function Orbit({
  radius,
  speed,
  tilt,
  color,
  tube,
  active,
}: {
  radius: number;
  speed: number;
  tilt: [number, number, number];
  color: string;
  tube: number;
  active: boolean;
}) {
  const orbit = useRef<Group>(null);
  useFrame((_, delta) => {
    if (active && orbit.current)
      orbit.current.rotation.y += Math.min(delta, 0.04) * speed;
  });

  return (
    <group ref={orbit} rotation={tilt}>
      <mesh>
        <torusGeometry args={[radius, tube, 8, 240]} />
        <meshBasicMaterial color={color} transparent opacity={0.56} />
      </mesh>
      <mesh position={[radius, 0, 0]} rotation={[0.25, 0.4, 0.1]}>
        <octahedronGeometry args={[0.11, 0]} />
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={1.4}
          metalness={0.62}
          roughness={0.16}
        />
      </mesh>
    </group>
  );
}

function OrbitingModules({ active }: { active: boolean }) {
  const modules = useRef<Group>(null);
  useFrame(({ clock }, delta) => {
    if (!active || !modules.current) return;
    modules.current.rotation.y += Math.min(delta, 0.04) * 0.12;
    modules.current.rotation.x = Math.sin(clock.elapsedTime * 0.22) * 0.08;
  });

  return (
    <group ref={modules} rotation={[0.22, 0, -0.16]}>
      {orbitingObjects.map((object, index) => (
        <group
          key={object.color}
          position={[
            Math.cos((index / orbitingObjects.length) * Math.PI * 2) * object.radius,
            Math.sin(index * 1.4) * 0.42,
            Math.sin((index / orbitingObjects.length) * Math.PI * 2) * object.radius,
          ]}
        >
          <mesh rotation={[index * 0.6, index * 0.8, index * 0.32]}>
            {object.shape === 'dodecahedron' ? (
              <dodecahedronGeometry args={[object.size, 0]} />
            ) : object.shape === 'icosahedron' ? (
              <icosahedronGeometry args={[object.size, 0]} />
            ) : (
              <octahedronGeometry args={[object.size, 0]} />
            )}
            <meshPhysicalMaterial
              color={object.color}
              emissive={object.color}
              emissiveIntensity={0.3}
              roughness={0.18}
              metalness={0.55}
              clearcoat={1}
              flatShading
            />
          </mesh>
          <mesh position={[0, -object.size * 2.1, 0]}>
            <sphereGeometry args={[0.025, 12, 12]} />
            <meshBasicMaterial color={object.color} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function StarField({ active }: { active: boolean }) {
  const points = useRef<Points>(null);
  const positions = useMemo(() => {
    const values = new Float32Array(560 * 3);
    let seed = 419;
    const random = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    for (let i = 0; i < values.length; i += 3) {
      const theta = random() * Math.PI * 2;
      const vertical = random() * 2 - 1;
      const radius = 2.3 + random() * 2.4;
      const planar = Math.sqrt(1 - vertical * vertical);
      values[i] = Math.cos(theta) * planar * radius;
      values[i + 1] = vertical * radius;
      values[i + 2] = Math.sin(theta) * planar * radius;
    }
    return values;
  }, []);

  useFrame((_, delta) => {
    if (active && points.current)
      points.current.rotation.y += Math.min(delta, 0.04) * 0.012;
  });

  return (
    <points ref={points}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial
        color="#c9bbff"
        size={0.018}
        transparent
        opacity={0.72}
        sizeAttenuation
        depthWrite={false}
      />
    </points>
  );
}

function SceneContents({ active }: { active: boolean }) {
  return (
    <>
      <ambientLight intensity={0.65} />
      <pointLight color="#ff87dc" intensity={25} distance={7} position={[2, 2.6, 2.2]} />
      <pointLight
        color="#778eff"
        intensity={28}
        distance={7}
        position={[-2.8, -1.1, -1.8]}
      />
      <pointLight color="#cba8ff" intensity={12} distance={5} position={[0.2, -2.8, 2]} />
      <spotLight
        color="#ffffff"
        intensity={15}
        angle={0.55}
        penumbra={0.8}
        position={[-1, 4, 4]}
      />
      <StarField active={active} />
      <Orbit
        radius={2.02}
        tube={0.009}
        speed={0.1}
        tilt={[1.1, 0.18, -0.36]}
        color="#e7a7f2"
        active={active}
      />
      <Orbit
        radius={2.26}
        tube={0.007}
        speed={-0.075}
        tilt={[0.45, 0.8, 0.76]}
        color="#89b9ff"
        active={active}
      />
      <Orbit
        radius={1.82}
        tube={0.006}
        speed={0.14}
        tilt={[1.42, -0.7, 0.22]}
        color="#b7a1ff"
        active={active}
      />
      <OrbitingModules active={active} />
      <CrystalCore active={active} />
    </>
  );
}

export default function ForgeScene({ active = true }: { active?: boolean }) {
  return (
    <Canvas
      aria-hidden="true"
      camera={{ position: [0, 0, 6.15], fov: 38 }}
      dpr={[1, 1.4]}
      frameloop={active ? 'always' : 'demand'}
      gl={{ alpha: true, antialias: true, powerPreference: 'low-power' }}
      performance={{ min: 0.7 }}
      fallback={null}
      onCreated={({ gl }) => {
        gl.setClearColor(0x000000, 0);
        gl.info.autoReset = true;
      }}
    >
      <SceneContents active={active} />
    </Canvas>
  );
}
