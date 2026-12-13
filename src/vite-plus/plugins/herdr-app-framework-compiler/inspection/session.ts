import type {
  InspectionDiagnostic,
  ModuleInspection,
} from "@/vite-plus/plugins/herdr-app-framework-compiler/inspection/contract";

export interface InspectionSession {
  add(module: ModuleInspection): void;
  diagnostics(items: InspectionDiagnostic[]): void;
  modules(): ModuleInspection[];
  allDiagnostics(): InspectionDiagnostic[];
  reset(): void;
}

export function createInspectionSession(): InspectionSession {
  let modules: ModuleInspection[] = [];
  let diagnostics: InspectionDiagnostic[] = [];
  return {
    add(module: ModuleInspection): void {
      modules = modules.filter((item) => item.id !== module.id);
      modules.push(module);
    },
    diagnostics(items: InspectionDiagnostic[]): void {
      diagnostics = [...diagnostics, ...items];
    },
    modules(): ModuleInspection[] {
      return [...modules];
    },
    allDiagnostics(): InspectionDiagnostic[] {
      return [...diagnostics];
    },
    reset(): void {
      modules = [];
      diagnostics = [];
    },
  };
}
