/*
 * JGrapes Event Driven Framework
 * Copyright (C) 2026 Michael N. Lipp
 * 
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as
 * published by the Free Software Foundation, either version 3 of the
 * License, or (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
 * GNU Affero General Public License for more details.
 *
 * You should have received a copy of the GNU Affero General Public License
 * along with this program.  If not, see <https://www.gnu.org/licenses/>.
 */

package jdbld;

import java.io.IOException;
import java.net.URI;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.jar.Attributes;
import static java.util.jar.Attributes.Name.IMPLEMENTATION_TITLE;
import static java.util.jar.Attributes.Name.IMPLEMENTATION_VENDOR;
import static java.util.jar.Attributes.Name.IMPLEMENTATION_VERSION;
import java.util.stream.Stream;
import jdbld.WebConsoleOSGiTest.RunRepo;
import jdbld.conlet.FormTest;
import jdbld.conlet.HelloAlpine;
import jdbld.conlet.HelloSolid;
import jdbld.conlet.HelloWorld;
import jdbld.conlet.LocalLogin;
import jdbld.conlet.MarkdownDisplay;
import jdbld.conlet.MessageBox;
import jdbld.conlet.OidcLogin;
import jdbld.conlet.StyleTest;
import jdbld.conlet.StyleTest2;
import jdbld.conlet.SysInfo;
import jdbld.console.AlpineJsConsole;
import jdbld.console.Base;
import jdbld.console.Bootstrap4Console;
import jdbld.console.JqueryUiConsole;
import jdbld.console.VueJsConsole;
import jdbld.provider.AashAlpineJs;
import jdbld.provider.AlpineJs;
import jdbld.provider.Bootstrap4;
import jdbld.provider.ChartJs;
import jdbld.provider.Datatables;
import jdbld.provider.Fontawesome;
import jdbld.provider.Forkawesome;
import jdbld.provider.Gridstack;
import jdbld.provider.JgwcVueComponents;
import jdbld.provider.JqUiTouchPunch;
import jdbld.provider.Jquery;
import jdbld.provider.JqueryUi;
import jdbld.provider.Lit;
import jdbld.provider.Luxon;
import jdbld.provider.MarkdownIt;
import jdbld.provider.Moment;
import jdbld.provider.RcWebcomponents;
import jdbld.provider.Vue;
import jdbld.provider.VueJs;
import jdbld.provider.Vuex;
import org.apache.maven.model.Developer;
import org.apache.maven.model.License;
import org.apache.maven.model.Scm;
import org.eclipse.aether.repository.RemoteRepository;
import org.eclipse.jgit.api.Git;
import org.eclipse.jgit.api.errors.GitAPIException;
import org.eclipse.jgit.errors.InvalidPatternException;
import org.eclipse.jgit.errors.RevisionSyntaxException;
import org.jdrupes.builder.api.BuildException;
import static org.jdrupes.builder.api.CoreProperties.*;
import org.jdrupes.builder.api.DocumentationDirectory;
import org.jdrupes.builder.api.InputTree;
import static org.jdrupes.builder.api.Intent.*;
import org.jdrupes.builder.api.MergedTestProject;
import org.jdrupes.builder.api.Project;
import org.jdrupes.builder.api.Resource;
import org.jdrupes.builder.api.ResourceType;
import static org.jdrupes.builder.api.ResourceType.*;
import org.jdrupes.builder.api.RootProject;
import org.jdrupes.builder.core.AbstractRootProject;
import org.jdrupes.builder.core.FileTreeBuilder;
import org.jdrupes.builder.core.FileTreeBuilder.Source;
import org.jdrupes.builder.core.VersionReporter;
import org.jdrupes.builder.eclipse.DefaultEclipseLauncherRequest;
import org.jdrupes.builder.eclipse.EclipseConfiguration;
import org.jdrupes.builder.eclipse.EclipseConfigurator;
import org.jdrupes.builder.ext.bnd.BndAnalyzer;
import org.jdrupes.builder.ext.bnd.BndBaselineEvaluation;
import org.jdrupes.builder.ext.bnd.BndBaseliner;
import org.jdrupes.builder.ext.checkstyle.CheckstyleChecker;
import static org.jdrupes.builder.ext.checkstyle.CheckstyleTypes.*;
import static org.jdrupes.builder.ext.git.GitProperties.*;
import static org.jdrupes.builder.ext.git.GitTypes.*;
import org.jdrupes.builder.ext.git.VersionTagger;
import org.jdrupes.builder.ext.nodejs.NpmExecutor;
import org.jdrupes.builder.ext.pmd.PmdChecker;
import static org.jdrupes.builder.ext.pmd.PmdTypes.*;
import org.jdrupes.builder.java.JavaCompiler;
import org.jdrupes.builder.java.JavaLibraryProject;
import org.jdrupes.builder.java.JavaProject;
import org.jdrupes.builder.java.JavaResourceCollector;
import org.jdrupes.builder.java.JavaResourceTree;
import static org.jdrupes.builder.java.JavaTypes.*;
import org.jdrupes.builder.java.LibraryBuilder;
import org.jdrupes.builder.junit.JUnitTestRunner;
import org.jdrupes.builder.mvnrepo.JavadocJarBuilder;
import org.jdrupes.builder.mvnrepo.MavenContext;
import org.jdrupes.builder.mvnrepo.MvnDeployDestination;
import static org.jdrupes.builder.mvnrepo.MvnProperties.*;
import org.jdrupes.builder.mvnrepo.MvnPublisher;
import org.jdrupes.builder.mvnrepo.MvnPublishingDestination;
import org.jdrupes.builder.mvnrepo.MvnRepoLookup;
import static org.jdrupes.builder.mvnrepo.MvnRepoTypes.*;
import org.jdrupes.builder.mvnrepo.MvnVersionType;
import org.jdrupes.builder.mvnrepo.PomFileGenerator;
import org.jdrupes.builder.mvnrepo.SourcesJarBuilder;
import org.jdrupes.gitversioning.api.VersionEvaluator;
import org.jdrupes.gitversioning.core.DefaultTagFilter;
import org.jdrupes.gitversioning.core.MavenStyleTagProcessor;
import org.w3c.dom.Document;
import org.w3c.dom.Node;

public class Root extends AbstractRootProject implements Unpublishable {

    @Override
    public void prepareProject(Project project) throws Exception {
        project.set(GroupId, "org.jgrapes");
        setupVersion(project);
        setupCommonGenerators(project);
        setupEclipseConfigurator(project);
    }

    public Root() throws IOException {
        super(name("JGrapes-WebConsole"));
        set(LookupRepositories, new RemoteRepository[] {
            MavenContext.mavenCentral(),
            MavenContext.jdbldDistribution(),
            MavenContext.createRepository("jgrapes-distribution",
                URI.create("https://codeberg.org/api/packages/JGrapes/maven"),
                MvnVersionType.RELEASE)
        });
        set(PublishingDestinations, new MvnPublishingDestination[] {
            new MvnDeployDestination(
                MvnVersionType.SNAPSHOT, MvnVersionType.RELEASE)
                    .repositoryUri(URI.create(
                        "https://codeberg.org/api/packages/JGrapes/maven"))
                    .id("codeberg")
        });

        dependency(Expose, project(AashAlpineJs.class));
        dependency(Expose, project(AashVueComponents.class));
        dependency(Expose, project(AlpineJs.class));
        dependency(Expose, project(AlpineJsConsole.class));
        dependency(Expose, project(Base.class));
        dependency(Expose, project(Bootstrap4.class));
        dependency(Expose, project(Bootstrap4Console.class));
        dependency(Expose, project(ChartJs.class));
        dependency(Expose, project(ConsoleApp.class));
        dependency(Expose, project(Datatables.class));
        dependency(Expose, project(Fontawesome.class));
        dependency(Expose, project(Forkawesome.class));
        dependency(Expose, project(FormTest.class));
        dependency(Expose, project(JgwcVueComponents.class));
        dependency(Expose, project(Jquery.class));
        dependency(Expose, project(JqueryUi.class));
        dependency(Expose, project(JqueryUiConsole.class));
        dependency(Expose, project(JqUiTouchPunch.class));
        dependency(Expose, project(Gridstack.class));
        dependency(Expose, project(HelloAlpine.class));
        dependency(Expose, project(HelloSolid.class));
        dependency(Expose, project(HelloWorld.class));
        dependency(Expose, project(Lit.class));
        dependency(Expose, project(LocalLogin.class));
        dependency(Expose, project(Luxon.class));
        dependency(Expose, project(MarkdownDisplay.class));
        dependency(Expose, project(MarkdownIt.class));
        dependency(Expose, project(MessageBox.class));
        dependency(Expose, project(Moment.class));
        dependency(Expose, project(OidcLogin.class));
        dependency(Expose, project(Rbac.class));
        dependency(Expose, project(RcWebcomponents.class));
        dependency(Expose, project(StyleTest.class));
        dependency(Expose, project(StyleTest2.class));
        dependency(Expose, project(SysInfo.class));
        dependency(Expose, project(Vue.class));
        dependency(Expose, project(VueJs.class));
        dependency(Expose, project(VueJsConsole.class));
        dependency(Expose, project(Vuex.class));

        // For npm init
        dependency(Consume, prepareNpm(new NpmExecutor(this)));

        // Build javadoc
        generator(JGrapesJavadoc::new);

        // Publish gh-pages
        generator(GhPagesPublisher::new);

        // Commands
        commandAlias("version").projects("**")
            .resources(of(ProjectVersionType).using(Supply));
        commandAlias("build").projects("**").without("WebConsoleExample")
            .resources(of(LibraryJarFileType).using(Supply));
        commandAlias("prepareJs")
            .resources(of(ExecResultType).withName("prepareJs"));
        commandAlias("javadoc").resources(of(JavadocDirectoryType));
        commandAlias("apidocs")
            .resources(of(new ResourceType<DocumentationDirectory>() {}));
//        commandAlias("pomFile").resources(of(PomFile.class));
        commandAlias("mavenInstallation")
            .description("Install artifacts in local maven repository")
            .projects("**").resources(
                of(MvnInstallationType).using(Supply));
        commandAlias("mavenPublication").resources(of(MvnPublicationType));
        commandAlias("test").resources(of(TestResultType));
        commandAlias("checkstyle").projects("**")
            .resources(of(CheckstyleResultType));
        commandAlias("pmd").projects("**").resources(of(PmdResultType));
        commandAlias("eclipse").projects("**")
            .resources(of(new ResourceType<EclipseConfiguration>() {}));
//        commandAlias("baseline").resources(of(BndBaselineEvaluation.class));
        commandAlias("eclipseLauncher").projects("WebConsoleTest")
            .resources(DefaultEclipseLauncherRequest.create("WebConsoleTest")
                .withMainClass("org.jgrapes.ap.consoleapp.ConsoleApp")
                .withVmArguments("-Djava.util.logging.config.file"
                    + "=jul-debug.properties -Xmx512m"));
        commandAlias("ghPagesPublication")
            .resources(of(new ResourceType<GhPagesPublication>() {}));
        commandAlias("prepareRunRepo").projects("**")
            .resources(of(new ResourceType<RunRepo>() {}).using(Consume));
        commandAlias("runGoGo")
            .resources(of(ExecResultType).withName("GoGo"));
        commandAlias("runOSGiTest")
            .resources(of(ExecResultType).withName("OSGiTest"));
        commandAlias("baseline")
            .resources(of(new ResourceType<BndBaselineEvaluation>() {}));
        commandAlias("releaseTag").projects("**")
            .resources(of(GitVersionTagType).using(Supply));
    }

    private static void setupVersion(Project project)
            throws IOException, GitAPIException, InvalidPatternException {
        if (project instanceof RootProject) {
            project.set(GitApi, Git.open(project.directory().toFile()));
        }

        // Unpublishables have no version
        if (project instanceof Unpublishable) {
            return;
        }

        // Use shortened project name for tags
        var shortened = project.name().startsWith(project.get(GroupId) + ".")
            ? project.name()
                .substring(project.<String> get(GroupId).length() + 1)
            : project.name();
        if ("manager".equals(shortened)) {
            shortened = "manager-app";
        }
        if ("http".equals(shortened)) {
            shortened = "http-base";
        }
        var tagPrefix = shortened.replace('.', '-') + "-";

        var evaluator = VersionEvaluator
            .forRepository(project.<Git> get(GitApi).getRepository())
            .subDirectory(project.directory())
            .tagFilter(new DefaultTagFilter().prepend(tagPrefix))
            .tagProcessor(new MavenStyleTagProcessor()
                .ignoreBranches("testing/.*", "release/.*", "develop/.*"));

        if (project instanceof VersionAdjuster adjuster) {
            adjuster.adjust(evaluator);
        }

        project.set(Version, evaluator.version());
        project.generator(VersionReporter::new);
        if (!(project instanceof Unpublishable)) {
            project.generator(VersionTagger::new)
                .prefixEvaluator(_ -> tagPrefix);
        }
    }

    private static void setupCommonGenerators(Project project) {
        if (project instanceof JavaProject) {
            if (!(project instanceof MergedTestProject)) {
                setupJavaBuild(project);
            } else {
                setupJavaTest(project);
            }
        }
        if (project instanceof JavaLibraryProject) {
            setupJavaLibraryBuild(project);
        }
    }

    private static void setupJavaBuild(Project project) {
        project.generator(JavaCompiler::new)
            .addSources(Path.of("src"), "**/*.java")
            .options("--release", "21");
        project.generator(JavaResourceCollector::new)
            .add(Path.of("resources"), "**/*");
        project.dependency(Consume, new CheckstyleChecker(project)
            .addSources(Path.of("src"), "**/*.java"));
        project.dependency(Consume, new PmdChecker(project).config(
            project.rootProject().directory().resolve("ruleset.xml"))
            .addSources(Path.of("src"), "**/*.java"));
    }

    private static void setupJavaTest(Project project) {
        project.generator(JavaCompiler::new).addSources(Path.of("test"),
            "**/*.java").options("--release", "21");
        project.generator(JavaResourceCollector::new).add(Path.of(
            "test-resources"), "**/*");
        project.dependency(Consume, new CheckstyleChecker(project)
            .addSources(Path.of("test"), "**/*.java"));
        project.dependency(Consume, new PmdChecker(project).config(
            project.rootProject().directory().resolve("ruleset.xml"))
            .addSources(Path.of("test"), "**/*.java"));
        project.dependency(Consume, new MvnRepoLookup()
            .resolve("junit:junit:4.13.2")
            .bom("org.junit:junit-bom:5.14.2")
            .resolve("org.junit.jupiter:junit-jupiter-api")
            .resolve("org.junit.jupiter:junit-jupiter-params")
            .resolve("org.junit.jupiter:junit-jupiter-engine",
                "org.junit.vintage:junit-vintage-engine",
                "net.jodah:concurrentunit:0.4.2"));
        project.dependency(Supply, JUnitTestRunner::new).syncOn(Root.class);
    }

    private static void setupJavaLibraryBuild(Project project) {
        // Generate POM
        project.generator(PomFileGenerator::new).adaptPom(model -> {
            model.setDescription("See URL.");
            model.setUrl("https://jgrapes.org/WebConsole.html");
            var scm = new Scm();
            scm.setUrl("scm:git@github.com:mnlipp/jgrapes.git");
            scm.setConnection("scm:git@github.com:mnlipp/jgrapes.git");
            scm.setDeveloperConnection("git@github.com:mnlipp/jgrapes.git");
            model.setScm(scm);
            var license = new License();
            license.setName("AGPL 3.0");
            license.setUrl("https://www.gnu.org/licenses/agpl-3.0.en.html");
            license.setDistribution("repo");
            model.setLicenses(List.of(license));
            var developer = new Developer();
            developer.setId("mnlipp");
            developer.setName("Michael N. Lipp");
            model.setDevelopers(List.of(developer));
        });

        // Build the library / bundle
        var gen = project.generator(LibraryBuilder::new)
            .addFrom(project.providers().select(Supply))
            .addAttributeValues(Map.of(
                IMPLEMENTATION_TITLE, project.name(),
                IMPLEMENTATION_VERSION, project.get(Version),
                IMPLEMENTATION_VENDOR, "Michael N. Lipp (mnl@mnl.de)")
                .entrySet().stream())
            .addManifestAttributes(project.resources(
                project.of(ManifestAttributesType).using(Consume)))
            .addEntries(project.resources(
                project.of(PomFileType).using(Supply))
                .map(pomFile -> Map.entry(Path.of("META-INF/maven")
                    .resolve((String) project.get(GroupId))
                    .resolve(project.name())
                    .resolve("pom.xml"), pomFile)));
        var git = project.<Git> get(GitApi);
        try {
            gen.attributes(
                Map.entry(new Attributes.Name("Git-Descriptor"),
                    git.describe().setAll(true).call()
                        + (git.status().call().getUncommittedChanges()
                            .isEmpty() ? "" : "-dirty")),
                Map.entry(new Attributes.Name("Git-SHA"),
                    git.getRepository().resolve("HEAD").getName()));
        } catch (GitAPIException | RevisionSyntaxException
                | IOException e) {
            throw new BuildException().from(project).cause(e);
        }

        // Provide OSGi data
        if (project.directory().resolve("bnd.bnd").toFile().exists()) {
            String bundleVersion = project.get(Version);
            if (bundleVersion.endsWith("-SNAPSHOT")) {
                bundleVersion = bundleVersion.replaceFirst("-", ".-")
                    .replaceAll("-SNAPSHOT$", "-\\${tstamp}-SNAPSHOT");
            } else {
                bundleVersion += ".ga";
            }
            project.dependency(Consume, BndAnalyzer::new)
                .instruction("Bundle-SymbolicName", project.name())
                .instructions(project.directory().resolve("bnd.bnd"))
                .instruction("Bundle-Version", bundleVersion)
                .instructions(
                    Map.of("-diffignore", "Git-Descriptor, Git-SHA",
                        "Bundle-Version", bundleVersion));
            if (project.name().startsWith("org.jgrapes.")) {
                project.dependency(Supply, BndBaseliner::new)
                    .addRepositories(project.get(LookupRepositories))
                    .instruction("-diffignore", "Git-Descriptor, Git-SHA");
            }
        }

        // Supply sources jar
        project.generator(SourcesJarBuilder::new).addTrees(
            project.resources(project.of(
                JavaSourceTreeType).using(Supply, Expose)));

        // Supply javadoc jar
        project.generator(JavadocJarBuilder::new);

        if (!(project instanceof Unpublishable)) {
            // Publish (deploy). Credentials and signing information is
            // obtained through properties.
            project.generator(MvnPublisher::new)
                .destinations(project.get(PublishingDestinations));
        }
    }

    /*
     * Called from project configurations.
     */
    public static NpmExecutor prepareNpm(NpmExecutor executor) {
        executor.nodeJsVersion("25.7.0").name("npmInstall");
        var project = executor.project();
        if (!(project instanceof RootProject)) {
            executor.required(project.rootProject()
                .resources(project.of(ExecResultType).using(Consume)
                    .withName("npmInstall")));
        }
        return executor;
    }

    public static NpmExecutor asBundleBuilder(NpmExecutor executor) {
        return prepareNpm(executor).name("bundleBuilder");
    }

    @SafeVarargs
    public static void asProjectBundleBuilder(NpmExecutor executor,
            Stream<? extends Resource>... dependencies) {
        asBundleBuilder(executor).args("run", "build")
            .required(Arrays.stream(dependencies).flatMap(s -> s))
            .required(Path.of("node_modules"), "**/*")
            .required(Path.of("src"), "**/*.ts")
            .required(Path.of("tsconfig.json"))
            .required(Path.of("rollup.config.mjs"))
            .provideResources(executor.project().of(JavaResourceTreeType),
                p -> Stream.of(JavaResourceTree.of(p, p.buildDirectory()
                    .resolve("generated/resources"), "**/*")));
    }

    public static void addNpmResourcesBuilder(NpmExecutor executor,
            Path target, InputTree<?>... nodeSources) {
        // Pass NpmExecutor instead of project to make sure that the project
        // has set up an NpmExecutor
        var project = executor.project();
        project.dependency(Supply, FileTreeBuilder::new)
            .into(project.buildDirectory().resolve("generated/npm-resources"))
            // "Derive" sources from NpmExecutor execution result to
            // make sure that npmInstall has been executed
            .add(project.resources(project.of(ExecResultType)
                .using(Consume, Supply).withName(executor.name()))
                .map(_ -> Arrays.stream(nodeSources)
                    .map(s -> Source.of(s).rename(p -> target.resolve(p))))
                .flatMap(s -> s))
            .provideResources(project.of(JavaResourceTreeType));
    }

    private static void setupEclipseConfigurator(Project project) {
        project.generator(new EclipseConfigurator(project)
            .adaptProjectConfiguration((Document doc,
                    Node buildSpec, Node natures) -> {
                if (project instanceof JavaProject) {
                    var cmd = buildSpec
                        .appendChild(doc.createElement("buildCommand"));
                    cmd.appendChild(doc.createElement("name"))
                        .appendChild(doc.createTextNode(
                            "net.sf.eclipsecs.core.CheckstyleBuilder"));
                    cmd.appendChild(doc.createElement("arguments"));
                    natures.appendChild(doc.createElement("nature"))
                        .appendChild(doc.createTextNode(
                            "net.sf.eclipsecs.core.CheckstyleNature"));
                    cmd = buildSpec
                        .appendChild(doc.createElement("buildCommand"));
                    cmd.appendChild(doc.createElement("name"))
                        .appendChild(doc.createTextNode(
                            "ch.acanda.eclipse.pmd.builder.PMDBuilder"));
                    cmd.appendChild(doc.createElement("arguments"));
                    natures.appendChild(doc.createElement("nature"))
                        .appendChild(doc.createTextNode(
                            "ch.acanda.eclipse.pmd.builder.PMDNature"));
                    if (project.directory().resolve("bnd.bnd").toFile()
                        .exists()) {
                        natures.appendChild(doc.createElement("nature"))
                            .appendChild(
                                doc.createTextNode("bndtools.core.bndnature"));
                    }
                }
            }).adaptClasspathConfiguration((doc, classpath) -> {
                if (project.directory().resolve("bnd.bnd").toFile().exists()) {
                    var entry = doc.createElement("classpathentry");
                    entry.setAttribute("kind", "con");
                    entry.setAttribute("path", "aQute.bnd.classpath.container");
                    classpath.appendChild(entry);
                }
            }).adaptJdtCorePrefs(props -> {
                var formatterPrefs = new java.util.Properties();
                try {
                    formatterPrefs.load(Root.class.getResourceAsStream(
                        "org.eclipse.jdt.core.formatter.prefs"));
                    formatterPrefs.entrySet().stream()
                        .forEach(e -> props.put(e.getKey(), e.getValue()));
                } catch (IOException e) {
                    throw new BuildException().from(project).cause(e);
                }
            }).adaptConfiguration(() -> {
                if (!(project instanceof JavaProject)) {
                    return;
                }
                try {
                    Files.copy(
                        Root.class.getResourceAsStream("net.sf.jautodoc.prefs"),
                        project.directory()
                            .resolve(".settings/net.sf.jautodoc.prefs"),
                        StandardCopyOption.REPLACE_EXISTING);
                    Files.copy(Root.class.getResourceAsStream("checkstyle"),
                        project.directory().resolve(".checkstyle"),
                        StandardCopyOption.REPLACE_EXISTING);
                    Files.copy(Root.class.getResourceAsStream("eclipse-pmd"),
                        project.directory().resolve(".eclipse-pmd"),
                        StandardCopyOption.REPLACE_EXISTING);
                } catch (IOException e) {
                    throw new BuildException().from(project).cause(e);
                }
            }));
    }
}
