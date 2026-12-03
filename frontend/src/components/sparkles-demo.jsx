import { SparklesCore } from "./ui/sparkles";

export default function SparklesPreview() {
  return (
    <section className="sparkles-preview">
      <h1>TaskForge</h1>
      <div className="sparkles-preview-field" aria-hidden="true">
        <span className="sparkles-preview-line sparkles-preview-line-soft" />
        <span className="sparkles-preview-line sparkles-preview-line-bright" />
        <SparklesCore
          background="transparent"
          minSize={0.4}
          maxSize={1}
          particleDensity={220}
          className="sparkles-preview-core"
          particleColor="#FFFFFF"
        />
        <div className="sparkles-preview-mask" />
      </div>
    </section>
  );
}
