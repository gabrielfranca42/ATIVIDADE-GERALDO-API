// Registra o Service Worker para transformar em PWA
if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('./sw.js').catch(err => console.log('Falha no SW:', err));
    });
}

// Elementos da DOM
const cepInput = document.getElementById('cepInput');
const form = document.getElementById('cepForm');
const btnGps = document.getElementById('btnGps');
const divResultado = document.getElementById('resultado');
const divLoading = document.getElementById('loading');

// Eventos
cepInput.addEventListener('input', aplicarMascara);
form.addEventListener('submit', function(e) {
    e.preventDefault();
    buscarCEP(cepInput.value);
});
btnGps.addEventListener('click', buscarPorGPS);

// Função de Máscara
function aplicarMascara(e) {
    let valor = e.target.value.replace(/\D/g, '');
    if (valor.length > 5) {
        valor = valor.replace(/^(\d{5})(\d)/, '$1-$2');
    }
    e.target.value = valor;
}

// Controladores de UI
function mostrarLoading(mostrar) {
    divLoading.classList.toggle('hidden', !mostrar);
    divResultado.classList.remove('visible');
}

function exibirMensagem(html, isError = false) {
    mostrarLoading(false);
    divResultado.innerHTML = html;
    divResultado.classList.add('visible');
    
    // Uso de Hardware: Vibração
    if ('vibrate' in navigator) {
        isError ? navigator.vibrate([200, 100, 200]) : navigator.vibrate(100);
    }
}

// Busca via CEP
async function buscarCEP(cepSujo) {
    let cepLimpo = cepSujo.replace(/\D/g, ''); 
    
    if (cepLimpo.length !== 8) {
        exibirMensagem("<p class='erro'>Digite um CEP válido com 8 números.</p>", true);
        return;
    }

    mostrarLoading(true);

    try {
        const resposta = await fetch(`https://viacep.com.br/ws/${cepLimpo}/json/`);
        const dados = await resposta.json();

        if (dados.erro) {
            exibirMensagem("<p class='erro'>CEP não encontrado!</p>", true);
            return;
        }

        exibirMensagem(`
            <strong>Rua:</strong> ${dados.logradouro || 'N/A'} <br>
            <strong>Bairro:</strong> ${dados.bairro || 'N/A'} <br>
            <strong>Cidade:</strong> ${dados.localidade} - ${dados.uf} <br>
            <strong>DDD:</strong> ${dados.ddd}
        `);
    } catch (erro) {
        exibirMensagem("<p class='erro'>Erro de conexão.</p>", true);
    }
}

// Uso de Hardware: Geolocalização
function buscarPorGPS() {
    if (!('geolocation' in navigator)) {
        exibirMensagem("<p class='erro'>Seu navegador não suporta GPS.</p>", true);
        return;
    }

    mostrarLoading(true);
    
    navigator.geolocation.getCurrentPosition(async (posicao) => {
        const lat = posicao.coords.latitude;
        const lon = posicao.coords.longitude;
        
        try {
            // Usa a API do OpenStreetMap para converter Coordenadas em CEP
            const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lon}`);
            const dados = await res.json();
            
            if (dados.address && dados.address.postcode) {
                const cepDescoberto = dados.address.postcode;
                cepInput.value = cepDescoberto;
                aplicarMascara({target: cepInput}); // aplica a máscara no input
                buscarCEP(cepDescoberto); // faz a busca na ViaCEP
            } else {
                exibirMensagem("<p class='erro'>Não foi possível determinar o CEP desta localização.</p>", true);
            }
        } catch (error) {
            exibirMensagem("<p class='erro'>Falha ao buscar localização no mapa.</p>", true);
        }
    }, (erro) => {
        exibirMensagem("<p class='erro'>Permissão de GPS negada ou erro ao localizar.</p>", true);
    }, { timeout: 10000 });
}