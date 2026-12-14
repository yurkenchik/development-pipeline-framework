import { readFileSync } from 'node:fs';

interface RegistryRule {
    readonly id: string;
    readonly prefix: string;
    readonly severity: string;
    readonly isolatable: boolean;
}

// The framework's registry.json, read once.
export class RuleRegistry {
    private readonly rules: Map<string, RegistryRule>;

    public constructor(path: string) {
        const parsed = JSON.parse(readFileSync(path, 'utf8')) as { rules: Array<RegistryRule> };
        this.rules = new Map(parsed.rules.map((rule) => [rule.id, rule]));
    }

    public find(id: string): RegistryRule | null {
        return this.rules.get(id) ?? null;
    }

    public prefixes(): Array<string> {
        return [...new Set([...this.rules.values()].map((rule) => rule.prefix))];
    }

    public hasBlockingIn(prefix: string): boolean {
        return [...this.rules.values()].some((rule) => rule.prefix === prefix && rule.severity === 'Blocking');
    }
}
