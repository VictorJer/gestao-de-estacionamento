using System.Net;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace Estacionamento.IntegrationTests;

[TestClass]
public sealed class SecurityConfigurationTests
{
    [TestMethod]
    public void HttpLocalDevFalhaForaDeDevelopment()
    {
        using var factory = CreateFactory("Production", enableHttpLocalDev: true, allowedOrigin: "https://localhost:8444");

        var exception = Assert.ThrowsExactly<InvalidOperationException>(() => factory.CreateClient());

        StringAssert.Contains(exception.ToString(), "só pode ser ativada em Development");
    }

    [TestMethod]
    public void OrigemHttpNaoPodeSubstituirOrigemHttpsConfigurada()
    {
        using var factory = CreateFactory("Development", enableHttpLocalDev: true, allowedOrigin: "http://localhost:4200");

        var exception = Assert.ThrowsExactly<InvalidOperationException>(() => factory.CreateClient());

        StringAssert.Contains(exception.ToString(), "origem HTTPS");
    }

    [TestMethod]
    public async Task OptInLocalPodeIniciarMantendoOrigemHttps()
    {
        using var factory = CreateFactory("Development", enableHttpLocalDev: true, allowedOrigin: "https://localhost:8444");
        using var client = factory.CreateClient(new WebApplicationFactoryClientOptions
        {
            BaseAddress = new Uri("https://localhost"),
            AllowAutoRedirect = false
        });

        var response = await client.GetAsync("/api/v1/session/antiforgery");

        Assert.AreEqual(HttpStatusCode.OK, response.StatusCode);
    }

    [TestMethod]
    public async Task FlagHttpLocalDevFicaDesativadaPorPadrao()
    {
        using var factory = CreateFactory("Development", enableHttpLocalDev: false, allowedOrigin: "https://localhost:8444");
        using var client = factory.CreateClient(new WebApplicationFactoryClientOptions
        {
            BaseAddress = new Uri("https://localhost"),
            AllowAutoRedirect = false
        });

        var response = await client.GetAsync("/api/v1/session/antiforgery");

        Assert.AreEqual(HttpStatusCode.OK, response.StatusCode);
        Assert.IsFalse(factory.Services.GetRequiredService<IConfiguration>().GetValue<bool>("Security:EnableHttpLocalDev"));
    }

    private static WebApplicationFactory<Program> CreateFactory(
        string environment,
        bool enableHttpLocalDev,
        string allowedOrigin) => new WebApplicationFactory<Program>().WithWebHostBuilder(web =>
    {
        web.UseEnvironment(environment);
        web.UseSetting("ConnectionStrings:DefaultConnection", "Server=localhost;Database=StartupValidation;Encrypt=True;TrustServerCertificate=True");
        web.UseSetting("Security:AllowedOrigin", allowedOrigin);
        if (enableHttpLocalDev) web.UseSetting("Security:EnableHttpLocalDev", "true");
    });
}
