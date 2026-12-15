/**
 * Extrai o modelo de um app Mendix (via Mendix Platform SDK) e gera
 * documentação em Markdown com diagramas Mermaid.
 *
 * Uso:
 *   MENDIX_TOKEN=<seu PAT> npm run docs -- --app <APP_ID> [--branch main] [--all-modules] [--json]
 */
import * as fs from "fs";
import * as path from "path";
import { MendixPlatformClient, setPlatformConfig } from "mendixplatformsdk";
import { IModel, domainmodels, microflows, pages, projects, security, enumerations, rest, constants, scheduledevents } from "mendixmodelsdk";

// ---------- argumentos ----------
function arg(name: string): string | undefined {
    const i = process.argv.indexOf(`--${name}`);
    return i >= 0 ? process.argv[i + 1] : undefined;
}
const APP_ID = arg("app") ?? process.env.MENDIX_APP_ID;
const BRANCH = arg("branch") ?? "main";
const OUT_DIR = path.resolve(arg("out") ?? "output");
const INCLUDE_MARKETPLACE = process.argv.includes("--all-modules");
const DUMP_JSON = process.argv.includes("--json");

if (!process.env.MENDIX_TOKEN) {
    console.error("Defina a variável de ambiente MENDIX_TOKEN com seu Personal Access Token.");
    process.exit(1);
}
if (!APP_ID) {
    console.error("Informe o App ID: --app <APP_ID> (ou MENDIX_APP_ID).");
    process.exit(1);
}
setPlatformConfig({ mendixToken: process.env.MENDIX_TOKEN });

// ---------- utilidades ----------
const write = (rel: string, content: string) => {
    const file = path.join(OUT_DIR, rel);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, content, "utf8");
};
const esc = (s: string | undefined | null) => (s ?? "").replace(/\|/g, "\\|").replace(/\r?\n/g, "<br>");
const mm = (s: string | undefined | null) => (s ?? "").replace(/["<>{}\[\]|]/g, " ").replace(/\s+/g, " ").trim();
const shortType = (structureTypeName: string) => structureTypeName.split("$")[1]?.replace(/(AttributeType|Type|Action)$/, "") ?? structureTypeName;

async function loadAll<T extends { load(): Promise<any> }>(items: T[], concurrency = 8): Promise<any[]> {
    const result: any[] = new Array(items.length);
    let next = 0;
    async function worker() {
        while (next < items.length) {
            const i = next++;
            result[i] = await items[i].load();
        }
    }
    await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, worker));
    return result;
}

function moduleOf(unit: { containerAsModule?: projects.IModule } | any): projects.IModule | undefined {
    let c: any = unit;
    while (c && !(c instanceof projects.Module)) c = c.container;
    return c as projects.IModule | undefined;
}
function textOf(t: any): string {
    if (!t) return "";
    const tr = t.translations?.[0];
    return tr?.text ?? "";
}

// ---------- domain model ----------
function attributeType(a: domainmodels.Attribute): string {
    const t: any = a.type;
    if (t instanceof domainmodels.EnumerationAttributeType) return `Enum(${t.enumerationQualifiedName})`;
    if (t instanceof domainmodels.StringAttributeType) return t.length > 0 ? `String(${t.length})` : "String(unlimited)";
    return shortType(t.structureTypeName);
}

function renderDomainModel(dm: domainmodels.DomainModel): string {
    const mod = moduleOf(dm)!.name;
    let md = `# Domain model — ${mod}\n\n`;
    if (dm.documentation) md += `${dm.documentation}\n\n`;

    // diagrama
    md += "```mermaid\nclassDiagram\n";
    for (const e of dm.entities) {
        md += `  class ${e.name} {\n`;
        for (const a of e.attributes) md += `    ${mm(attributeType(a))} ${a.name}\n`;
        md += "  }\n";
        const g: any = e.generalization;
        if (g instanceof domainmodels.Generalization && g.generalizationQualifiedName) {
            md += `  ${mm(g.generalizationQualifiedName).replace(/\./g, "_")} <|-- ${e.name}\n`;
        }
    }
    for (const a of dm.associations) {
        const card = a.type === domainmodels.AssociationType.ReferenceSet ? '"*" -- "*"' : '"*" -- "1"';
        md += `  ${a.parent.name} ${card} ${a.child.name} : ${a.name}\n`;
    }
    md += "```\n\n";

    // detalhes
    for (const e of dm.entities) {
        md += `## ${e.name}\n\n`;
        md += `- **Persistente:** ${(e.generalization as any)?.persistable === false ? "não" : "sim"}\n`;
        const g: any = e.generalization;
        if (g instanceof domainmodels.Generalization) md += `- **Herda de:** ${g.generalizationQualifiedName}\n`;
        if (e.documentation) md += `\n${e.documentation}\n`;
        md += "\n| Atributo | Tipo | Documentação |\n|---|---|---|\n";
        for (const a of e.attributes) md += `| ${a.name} | ${esc(attributeType(a))} | ${esc(a.documentation)} |\n`;
        if (e.validationRules.length) {
            md += "\n**Regras de validação:**\n";
            for (const v of e.validationRules) md += `- ${v.attributeQualifiedName}: ${esc(shortType(v.ruleInfo.structureTypeName))} — ${esc(textOf(v.errorMessage))}\n`;
        }
        if (e.accessRules.length) {
            md += "\n**Regras de acesso:**\n\n| Papéis | Criar | Apagar | XPath |\n|---|---|---|---|\n";
            for (const r of e.accessRules) {
                md += `| ${esc(r.moduleRolesQualifiedNames.join(", "))} | ${r.allowCreate ? "✅" : "—"} | ${r.allowDelete ? "✅" : "—"} | ${esc(r.xPathConstraint)} |\n`;
            }
        }
        md += "\n";
    }
    if (dm.associations.length) {
        md += "## Associações\n\n| Nome | De | Para | Tipo | Dono |\n|---|---|---|---|---|\n";
        for (const a of dm.associations) md += `| ${a.name} | ${a.parent.name} | ${a.child.name} | ${a.type.name} | ${a.owner.name} |\n`;
    }
    return md;
}

// ---------- microflows / nanoflows ----------
function describeObject(o: any): { label: string; shape: "rect" | "diamond" | "round" } {
    if (o instanceof microflows.StartEvent) return { label: "Início", shape: "round" };
    if (o instanceof microflows.EndEvent) return { label: o.returnValue ? `Fim: ${o.returnValue}` : "Fim", shape: "round" };
    if (o instanceof microflows.ErrorEvent) return { label: "Erro", shape: "round" };
    if (o instanceof microflows.ExclusiveSplit) {
        const cond: any = o.splitCondition;
        return { label: o.caption || cond?.expression || cond?.ruleCall?.ruleQualifiedName || "Decisão", shape: "diamond" };
    }
    if (o instanceof microflows.InheritanceSplit) return { label: o.caption || `Split ${o.splitVariableName}`, shape: "diamond" };
    if (o instanceof microflows.ExclusiveMerge) return { label: "merge", shape: "round" };
    if (o instanceof microflows.LoopedActivity) return { label: `Loop ${(o as any).loopSource?.listVariableName ?? ""}`, shape: "rect" };
    if (o instanceof microflows.ActionActivity) {
        const action: any = o.action;
        let label = o.caption && !o.autoGenerateCaption ? o.caption : shortType(action?.structureTypeName ?? "Ação");
        if (action instanceof microflows.MicroflowCallAction) label += `: ${action.microflowCall?.microflowQualifiedName ?? ""}`;
        return { label, shape: "rect" };
    }
    if (o instanceof microflows.MicroflowParameterObject) return { label: `Param ${o.name}`, shape: "round" };
    if (o instanceof microflows.Annotation) return { label: "", shape: "rect" };
    return { label: shortType(o.structureTypeName), shape: "rect" };
}

function renderFlow(mf: microflows.MicroflowBase, kind: string): string {
    let md = `## ${mf.name}\n\n`;
    if (mf.documentation) md += `${mf.documentation}\n\n`;
    const objs = mf.objectCollection.objects;
    const params = objs.filter((o): o is microflows.MicroflowParameterObject => o instanceof microflows.MicroflowParameterObject);
    if (params.length) md += `**Parâmetros:** ${params.map((p) => `\`${p.name}\` (${shortType((p as any).variableType?.structureTypeName ?? "")}${(p as any).variableType?.entityQualifiedName ? " " + (p as any).variableType.entityQualifiedName : ""})`).join(", ")}\n\n`;
    const rt: any = (mf as any).microflowReturnType ?? (mf as any).returnType;
    if (rt) md += `**Retorno:** ${shortType(rt.structureTypeName)}${rt.entityQualifiedName ? " " + rt.entityQualifiedName : ""}\n\n`;
    if (kind === "Microflow") {
        const roles = (mf as microflows.Microflow).allowedModuleRolesQualifiedNames;
        if (roles?.length) md += `**Papéis permitidos:** ${roles.join(", ")}\n\n`;
    }
    const notes = objs.filter((o): o is microflows.Annotation => o instanceof microflows.Annotation);
    for (const n of notes) if (n.caption) md += `> 📝 ${esc(n.caption)}\n\n`;

    const ids = new Map<string, string>();
    let mermaid = "```mermaid\nflowchart TD\n";
    objs.forEach((o, i) => {
        if (o instanceof microflows.Annotation || o instanceof microflows.MicroflowParameterObject) return;
        const id = `n${i}`;
        ids.set(o.id, id);
        const { label, shape } = describeObject(o);
        const l = mm(label) || " ";
        mermaid += shape === "diamond" ? `  ${id}{"${l}"}\n` : shape === "round" ? `  ${id}(["${l}"])\n` : `  ${id}["${l}"]\n`;
    });
    for (const f of mf.flows) {
        if (!(f instanceof microflows.SequenceFlow)) continue;
        const a = ids.get(f.origin.id), b = ids.get(f.destination.id);
        if (!a || !b) continue;
        const cv: any = f.caseValues?.[0];
        const caseLabel = cv?.value ?? (cv instanceof microflows.InheritanceCase ? cv.valueQualifiedName : undefined);
        const label = f.isErrorHandler ? "erro" : caseLabel;
        mermaid += label ? `  ${a} -->|${mm(String(label))}| ${b}\n` : `  ${a} --> ${b}\n`;
    }
    mermaid += "```\n\n";
    return md + mermaid;
}

// ---------- páginas ----------
function renderPages(list: pages.Page[], mod: string): string {
    let md = `# Páginas — ${mod}\n\n| Página | Título | Layout | URL | Papéis permitidos |\n|---|---|---|---|---|\n`;
    for (const p of list) {
        const layout = (p.layoutCall as any)?.layoutQualifiedName ?? "";
        md += `| ${p.name} | ${esc(textOf(p.title))} | ${esc(layout)} | ${esc(p.url)} | ${esc(p.allowedRolesQualifiedNames.join(", "))} |\n`;
    }
    for (const p of list) if (p.documentation) md += `\n### ${p.name}\n\n${p.documentation}\n`;
    return md;
}

// ---------- main ----------
async function main() {
    const client = new MendixPlatformClient();
    console.log(`Criando working copy temporária do app ${APP_ID} (branch ${BRANCH})...`);
    const wc = await client.getApp(APP_ID!).createTemporaryWorkingCopy(BRANCH);
    const model: IModel = await wc.openModel();

    const modules = model.allModules().filter((m) => INCLUDE_MARKETPLACE || !m.fromAppStore);
    const moduleNames = new Set(modules.map((m) => m.name));
    const inScope = (u: any) => moduleNames.has(moduleOf(u)?.name ?? "");
    console.log(`Módulos: ${[...moduleNames].join(", ")}`);

    const index: string[] = [`# Documentação técnica do app\n`, `Gerado em ${new Date().toISOString()} a partir do branch \`${BRANCH}\`.\n`];

    // segurança do projeto
    const [projSec] = await loadAll(model.allProjectSecurities());
    if (projSec) {
        const ps = projSec as security.ProjectSecurity;
        let md = `# Segurança\n\n- **Nível de segurança:** ${ps.securityLevel.name}\n- **Papel administrador:** ${ps.adminUserRoleName ?? ""}\n\n## Papéis de usuário\n\n| Papel | Papéis de módulo | Descrição |\n|---|---|---|\n`;
        for (const r of ps.userRoles) md += `| ${r.name} | ${esc(r.moduleRolesQualifiedNames.join(", "))} | ${esc(r.description)} |\n`;
        write("seguranca.md", md);
        index.push(`- [Segurança](seguranca.md)`);
    }

    // por módulo
    const dms = (await loadAll(model.allDomainModels().filter(inScope))) as domainmodels.DomainModel[];
    const mfs = (await loadAll(model.allMicroflows().filter(inScope))) as microflows.Microflow[];
    const nfs = (await loadAll(model.allNanoflows().filter(inScope))) as microflows.Nanoflow[];
    const pgs = (await loadAll(model.allPages().filter(inScope))) as pages.Page[];
    const ens = (await loadAll(model.allEnumerations().filter(inScope))) as enumerations.Enumeration[];
    const cons = (await loadAll(model.allConstants().filter(inScope))) as constants.Constant[];
    const sch = (await loadAll(model.allScheduledEvents().filter(inScope))) as scheduledevents.ScheduledEvent[];
    const crs = (await loadAll(model.allConsumedRestServices().filter(inScope))) as rest.ConsumedRestService[];
    const prs = (await loadAll(model.allPublishedRestServices().filter(inScope))) as rest.PublishedRestService[];

    for (const mod of [...moduleNames].sort()) {
        const of = <T>(arr: T[]) => arr.filter((u) => moduleOf(u)?.name === mod);
        const links: string[] = [];

        const dm = of(dms)[0];
        if (dm && dm.entities.length) { write(`${mod}/domain-model.md`, renderDomainModel(dm)); links.push(`[Domain model](${mod}/domain-model.md)`); }

        const mfl = of(mfs).sort((a, b) => a.name.localeCompare(b.name));
        if (mfl.length) { write(`${mod}/microflows.md`, `# Microflows — ${mod}\n\n` + mfl.map((m) => renderFlow(m, "Microflow")).join("")); links.push(`[Microflows (${mfl.length})](${mod}/microflows.md)`); }

        const nfl = of(nfs).sort((a, b) => a.name.localeCompare(b.name));
        if (nfl.length) { write(`${mod}/nanoflows.md`, `# Nanoflows — ${mod}\n\n` + nfl.map((m) => renderFlow(m, "Nanoflow")).join("")); links.push(`[Nanoflows (${nfl.length})](${mod}/nanoflows.md)`); }

        const pgl = of(pgs).sort((a, b) => a.name.localeCompare(b.name));
        if (pgl.length) { write(`${mod}/paginas.md`, renderPages(pgl, mod)); links.push(`[Páginas (${pgl.length})](${mod}/paginas.md)`); }

        let other = "";
        const enl = of(ens);
        if (enl.length) {
            other += "## Enumerações\n\n";
            for (const e of enl) other += `### ${e.name}\n\n| Valor | Legenda |\n|---|---|\n${e.values.map((v) => `| ${v.name} | ${esc(textOf(v.caption))} |`).join("\n")}\n\n`;
        }
        const conl = of(cons);
        if (conl.length) {
            other += "## Constantes\n\n| Nome | Tipo | Valor padrão | Exposta ao cliente |\n|---|---|---|---|\n";
            for (const c of conl) other += `| ${c.name} | ${shortType(c.type.structureTypeName)} | ${esc(c.defaultValue)} | ${c.exposedToClient ? "sim" : "não"} |\n`;
            other += "\n";
        }
        const schl = of(sch);
        if (schl.length) {
            other += "## Eventos agendados\n\n| Nome | Microflow | Intervalo | Ativo |\n|---|---|---|---|\n";
            for (const s of schl) other += `| ${s.name} | ${s.microflowQualifiedName} | ${s.interval} ${s.intervalType.name} | ${s.enabled ? "sim" : "não"} |\n`;
            other += "\n";
        }
        const crl = of(crs);
        if (crl.length) {
            other += "## Serviços REST consumidos\n\n";
            for (const s of crl) other += `- **${s.name}** — ${esc((s as any).baseUrl?.value ?? "")}\n`;
            other += "\n";
        }
        const prl = of(prs);
        if (prl.length) {
            other += "## Serviços REST publicados\n\n";
            for (const s of prl) {
                other += `### ${s.name} (\`/${s.path}\`, v${s.version})\n\n| Método | Caminho | Microflow |\n|---|---|---|\n`;
                for (const r of s.resources) for (const op of r.operations) other += `| ${op.httpMethod.name} | ${esc(r.name + "/" + op.path)} | ${op.microflowQualifiedName} |\n`;
                other += "\n";
            }
        }
        if (other) { write(`${mod}/outros.md`, `# Outros elementos — ${mod}\n\n${other}`); links.push(`[Enumerações, constantes, agendamentos e integrações](${mod}/outros.md)`); }

        if (DUMP_JSON) {
            const json = { domainModel: dm?.toJSON(), microflows: mfl.map((m) => m.toJSON()), nanoflows: nfl.map((m) => m.toJSON()), pages: pgl.map((p) => p.toJSON()) };
            write(`${mod}/model.json`, JSON.stringify(json, null, 2));
        }

        if (links.length) index.push(`\n## ${mod}\n\n${links.map((l) => `- ${l}`).join("\n")}`);
        console.log(`  ✔ ${mod}`);
    }

    write("README.md", index.join("\n") + "\n");
    console.log(`\nDocumentação gerada em ${OUT_DIR}`);
}

main().catch((e) => {
    console.error("Falhou:", e?.message ?? e);
    process.exit(1);
});
