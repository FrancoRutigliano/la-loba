import { defineRailway, github, project, service } from "railway/iac";
// This repository manages only its own resources in the environment. Other
// repositories export their own partial name.
// See https://docs.railway.com/infrastructure-as-code#multi-repo-projects
export const partial = "la-loba";
export default defineRailway(() => {
  const laLoba = service("la-loba", {
    source: github("FrancoRutigliano/la-loba", { branch: "main", checkSuites: false }),
    build: { buildEnvironment: "V3", builder: "DOCKERFILE", dockerfilePath: "Dockerfile" },
    healthcheck: "/healthz",
    healthcheckTimeout: 30,
    replicas: { "us-east4-eqdc4a": 1 },
  });

  return project("la-loba", {
    variables: { managed: false },
    resources: [laLoba],
  });
});
