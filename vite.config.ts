import preact from "@preact/preset-vite";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [preact()],
  build: {
    target: "es2022",
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: "three-core", test: /three[\\/]build[\\/]three\.core/ },
            {
              name: "three",
              test: /node_modules[\\/]three[\\/](?!examples[\\/]jsm[\\/](loaders|libs)[\\/])/,
            },
          ],
        },
      },
    },
  },
});
