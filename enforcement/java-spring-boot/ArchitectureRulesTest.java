package com.acme.architecture;

import com.tngtech.archunit.core.domain.JavaClasses;
import com.tngtech.archunit.core.importer.ClassFileImporter;
import com.tngtech.archunit.core.importer.ImportOption;
import com.tngtech.archunit.lang.ArchRule;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;

import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.classes;
import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.noClasses;
import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.fields;
import static com.tngtech.archunit.library.Architectures.layeredArchitecture;

/**
 * Java/Spring vector of the Pipeline Rules enforcement layer.
 *
 * Encodes the mechanical DDD rules as ArchUnit assertions. Runs as a normal JUnit 5 test,
 * so a failing rule fails the build (CI is the authority).
 *
 * Enforces:
 *   ARC-002  dependencies point inward only            -> layeredArchitecture()
 *   ARC-003  domain knows no infrastructure             -> layer access rules
 *   ARC-004  application knows no infrastructure impl    -> layer access rules
 *   ARC-005  presentation knows no infrastructure impl   -> layer access rules
 *   ARC-010  framework types stay at the edge            -> no javax/jakarta/spring in domain
 *   ARC-160  package-by-layer-within-context             -> package structure assertion
 *   ARC-161  framework annotations out of the domain     -> no Spring stereotypes in domain
 *   ARC-162  constructor injection only (no @Autowired field injection)
 *
 * ADOPT: set BASE_PACKAGE to your group id. Assumes the canonical tree:
 *   com.acme.<context>.domain
 *   com.acme.<context>.application
 *   com.acme.<context>.infrastructure
 *   com.acme.<context>.presentation
 */
class ArchitectureRulesTest {

    private static final String BASE_PACKAGE = "com.acme";

    private static JavaClasses classesUnderTest;

    @BeforeAll
    static void importClasses() {
        classesUnderTest = new ClassFileImporter()
                .withImportOption(ImportOption.Predefined.DO_NOT_INCLUDE_TESTS)
                .importPackages(BASE_PACKAGE);
    }

    // ARC-002 / ARC-003 / ARC-004 / ARC-005 — the inward-only layered dependency rule.
    @Test
    void layers_only_depend_inward() {
        ArchRule rule = layeredArchitecture()
                .consideringOnlyDependenciesInLayers()
                .layer("Domain").definedBy("..domain..")
                .layer("Application").definedBy("..application..")
                .layer("Infrastructure").definedBy("..infrastructure..")
                .layer("Presentation").definedBy("..presentation..")
                // ARC-003: nothing the domain does may reach outward.
                .whereLayer("Domain").mayOnlyBeAccessedByLayers("Application", "Infrastructure", "Presentation")
                // ARC-004: application is reachable from the edges, depends only on domain.
                .whereLayer("Application").mayOnlyBeAccessedByLayers("Infrastructure", "Presentation")
                // ARC-005 + ARC-002: infrastructure & presentation are the outermost; nobody inward depends on them.
                .whereLayer("Infrastructure").mayNotBeAccessedByAnyLayer()
                .whereLayer("Presentation").mayNotBeAccessedByAnyLayer();
        rule.check(classesUnderTest);
    }

    // ARC-003 (explicit) — domain must not import application/infrastructure/presentation.
    @Test
    void domain_imports_nothing_outward() {
        noClasses().that().resideInAPackage("..domain..")
                .should().dependOnClassesThat()
                .resideInAnyPackage("..application..", "..infrastructure..", "..presentation..")
                .because("ARC-003: the domain is the innermost layer.")
                .check(classesUnderTest);
    }

    // ARC-010 + ARC-161 — no framework/persistence/web types or Spring stereotypes in the domain.
    @Test
    void domain_is_free_of_framework_types() {
        noClasses().that().resideInAPackage("..domain..")
                .should().dependOnClassesThat()
                .resideInAnyPackage(
                        "org.springframework..",   // ARC-161 stereotypes + ARC-010 Spring types
                        "jakarta.persistence..",   // ARC-010 / ARC-163 — JPA belongs to infrastructure
                        "javax.persistence..",
                        "jakarta.servlet..",       // ARC-010 — web is presentation/infrastructure
                        "com.fasterxml.jackson..") // ARC-010 — serialization is an edge concern
                .because("ARC-010/ARC-161: the domain speaks no framework.")
                .check(classesUnderTest);
    }

    // ARC-161 — Spring stereotypes must not annotate domain classes.
    @Test
    void domain_classes_carry_no_spring_stereotypes() {
        noClasses().that().resideInAPackage("..domain..")
                .should().beAnnotatedWith("org.springframework.stereotype.Component")
                .orShould().beAnnotatedWith("org.springframework.stereotype.Service")
                .orShould().beAnnotatedWith("org.springframework.stereotype.Repository")
                .orShould().beAnnotatedWith("org.springframework.web.bind.annotation.RestController")
                .because("ARC-161: framework annotations stay out of the domain.")
                .check(classesUnderTest);
    }

    // ARC-162 — constructor injection only: no @Autowired on fields anywhere.
    @Test
    void no_field_injection() {
        noClasses().should().beAnnotatedWith("org.springframework.beans.factory.annotation.Autowired")
                .because("ARC-162: use constructor injection, not field/setter @Autowired.");
        // ArchUnit note: the check above targets class-level; the field-level guard is below.
        fields().should().notBeAnnotatedWith("org.springframework.beans.factory.annotation.Autowired")
                .because("ARC-162: no @Autowired field injection — inject via the constructor.")
                .check(classesUnderTest);
    }

    // ARC-160 — package-by-layer-within-context: every non-shared class sits under one of the
    // four layer segments of its context. Catches stray top-level or mis-placed classes.
    @Test
    void every_class_lives_in_a_known_layer() {
        classes().that().resideOutsideOfPackages(BASE_PACKAGE + ".shared..", BASE_PACKAGE + ".architecture..")
                .should().resideInAnyPackage("..domain..", "..application..", "..infrastructure..", "..presentation..")
                .because("ARC-160: package-by-layer-within-context — no orphan packages.")
                .check(classesUnderTest);
    }
}
