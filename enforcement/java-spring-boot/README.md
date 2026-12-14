> **Status:** Java/Spring vector — ArchUnit adoption guide.
> **Last updated at:** 2026-09-08 · Rules enforced: ARC-002/003/004/005/010/160/161/162.

# Java / Spring Boot enforcement

[`ArchitectureRulesTest.java`](./ArchitectureRulesTest.java) encodes the mechanical DDD layering rules as an [ArchUnit](https://www.archunit.org/) JUnit 5 test. It runs in your normal test phase, so a layering violation **fails the build** — CI is the authority.

## 1. Add the dependency

**Maven** (`pom.xml`):
```xml
<dependency>
  <groupId>com.tngtech.archunit</groupId>
  <artifactId>archunit-junit5</artifactId>
  <version>1.3.0</version>
  <scope>test</scope>
</dependency>
```

**Gradle** (`build.gradle`):
```groovy
testImplementation 'com.tngtech.archunit:archunit-junit5:1.3.0'
```

## 2. Adopt

1. Copy `ArchitectureRulesTest.java` into `src/test/java/com/acme/architecture/`.
2. Set `BASE_PACKAGE` to your real group id (replaces the neutral `com.acme`).
3. Confirm your tree matches the canonical layers per context:
   ```
   com.<org>.<context>.domain
   com.<org>.<context>.application
   com.<org>.<context>.infrastructure
   com.<org>.<context>.presentation
   ```
4. Run: `mvn test` / `./gradlew test`.

## 3. What each test maps to

| Test method | Rule IDs |
|-------------|----------|
| `layers_only_depend_inward` | ARC-002/003/004/005 |
| `domain_imports_nothing_outward` | ARC-003 |
| `domain_is_free_of_framework_types` | ARC-010, ARC-161, ARC-163 |
| `domain_classes_carry_no_spring_stereotypes` | ARC-161 |
| `no_field_injection` | ARC-162 |
| `every_class_lives_in_a_known_layer` | ARC-160 |

## 4. Honest limits

- ArchUnit reasons over **compiled bytecode**, so it sees dependencies and annotations, not statement bodies — it cannot prove ARC-011 (config injected) or FMT-043 (magic numbers). Those stay in the judgment set / a static-analysis tool (Checkstyle/PMD/SonarQube) if you choose to add one.
- `every_class_lives_in_a_known_layer` assumes package-by-layer-within-context; if you use package-by-feature with layer leaves, adjust the package matchers.
