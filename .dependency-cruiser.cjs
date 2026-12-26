const coreLayers = "^src/(contracts|data|rules|sim|view-models|save)/";

module.exports = {
  forbidden: [
    {
      name: "core-no-ui-libraries",
      severity: "error",
      from: { path: coreLayers },
      to: { path: "(^|node_modules/)(@types/)?(three|preact|@preact)(/|$)" },
    },
    {
      name: "core-no-platform-layers",
      severity: "error",
      from: { path: coreLayers },
      to: { path: "^src/", pathNot: coreLayers },
    },
    {
      name: "no-circular",
      severity: "error",
      from: {},
      to: { circular: true },
    },
    {
      name: "no-unresolvable",
      severity: "error",
      from: {},
      to: { couldNotResolve: true },
    },
  ],
  options: {
    doNotFollow: { path: "node_modules" },
    tsPreCompilationDeps: true,
    tsConfig: { fileName: "tsconfig.json" },
    enhancedResolveOptions: {
      exportsFields: ["exports"],
      conditionNames: ["import", "require", "node", "default", "types"],
    },
  },
};
