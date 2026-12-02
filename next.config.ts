import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "export",
  trailingSlash: true,
  images: { unoptimized: true },
  // Pas de fichier AGENTS.md généré à la racine du projet.
  agentRules: false,
};

export default nextConfig;
