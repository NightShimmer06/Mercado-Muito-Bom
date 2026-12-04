document.addEventListener('DOMContentLoaded', () => {
    // =========================================================
    // 1. ESTADO DO CARRINHO E PERSISTÊNCIA (LOCALSTORAGE)
    // =========================================================
    let carrinho = JSON.parse(localStorage.getItem('mercado_carrinho')) || [];
    let cupomAtivo = null;
    const META_FRETE_GRATIS = 90.00;

    function salvarCarrinho() {
        localStorage.setItem('mercado_carrinho', JSON.stringify(carrinho));
        atualizarContadorTopo();
        renderizarCarrinho();
    }

    function formatarMoeda(valor) {
        return valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
    }

    function extrairPreco(texto) {
        if (!texto) return 0;
        const match = texto.match(/R\$\s*(\d+[.,]\d{2})/);
        if (!match) return 0;
        return parseFloat(match[1].replace('.', '').replace(',', '.'));
    }

    function extrairRegraAtacado(card) {
        const smallText = card.querySelector('.wholesale-price small')?.textContent || '';
        const strongText = card.querySelector('.price-row strong')?.textContent || '';
        const retailText = card.querySelector('.retail-price')?.textContent || '';

        const matchQtd = smallText.match(/(\d+)\s*unid/i);
        const precoDestaque = extrairPreco(strongText);
        const precoVarejo = extrairPreco(retailText);

        if (matchQtd && precoVarejo > 0) {
            return {
                qtdMinima: parseInt(matchQtd[1], 10),
                precoAtacado: precoDestaque,
                precoVarejo: precoVarejo
            };
        }

        return {
            qtdMinima: 1,
            precoAtacado: precoDestaque,
            precoVarejo: precoDestaque
        };
    }

    // =========================================================
    // 2. CAPTURA DOS PRODUTOS AO CLICAR EM "ADICIONAR"
    // =========================================================
    const botoesAdicionar = document.querySelectorAll('.product-card .btn-add');

    botoesAdicionar.forEach((botao) => {
        botao.addEventListener('click', (e) => {
            e.preventDefault();
            const card = botao.closest('.product-card');
            if (!card) return;

            const titulo = card.querySelector('.product-title')?.textContent.trim() || 'Produto';
            const imagem = card.querySelector('.product-img img')?.getAttribute('src') || '';
            const precos = extrairRegraAtacado(card);

            const itemExistente = carrinho.find(item => item.titulo === titulo);
            if (itemExistente) {
                itemExistente.quantidade += 1;
            } else {
                carrinho.push({
                    titulo,
                    imagem,
                    quantidade: 1,
                    qtdMinima: precos.qtdMinima,
                    precoAtacado: precos.precoAtacado,
                    precoVarejo: precos.precoVarejo
                });
            }

            const textoOriginal = botao.textContent;
            botao.textContent = '✓ Adicionado!';
            botao.style.backgroundColor = 'var(--cor-preco)';
            setTimeout(() => {
                botao.textContent = textoOriginal;
                botao.style.backgroundColor = '';
            }, 900);

            salvarCarrinho();
            abrirDrawerCarrinho();
        });
    });
    // =========================================================
    // 3. CONTROLE DA GAVETA DO CARRINHO (.drawer-carrinho)
    // =========================================================
    const drawerCarrinho = document.querySelector('.drawer-carrinho');
    const linksAbrirCarrinho = Array.from(document.querySelectorAll('.menu-lista a, a')).filter(
        a => a.textContent.trim().toLowerCase().startsWith('carrinho') ||
             a.getAttribute('href')?.includes('carrinho')
    );
    const linksFecharCarrinho = document.querySelectorAll('.drawer-carrinho .btn-fechar, .drawer-carrinho .fundo-fechar');

    function abrirDrawerCarrinho() {
        if (!drawerCarrinho) return;
        drawerCarrinho.style.display = 'block';
        renderizarCarrinho();
    }

    function fecharDrawerCarrinho() {
        if (!drawerCarrinho) return;
        drawerCarrinho.style.display = 'none';
        if (window.location.hash.includes('carrinho')) {
            history.replaceState(null, null, ' ');
        }
    }

    linksAbrirCarrinho.forEach(link => {
        link.addEventListener('click', (e) => {
            e.preventDefault();
            abrirDrawerCarrinho();
        });
    });

    linksFecharCarrinho.forEach(link => {
        link.addEventListener('click', (e) => {
            e.preventDefault();
            fecharDrawerCarrinho();
        });
    });

    function atualizarContadorTopo() {
        const totalItens = carrinho.reduce((acc, item) => acc + item.quantidade, 0);
        linksAbrirCarrinho.forEach(link => {
            if (link.textContent.trim().toLowerCase().startsWith('carrinho')) {
                link.textContent = `Carrinho (${totalItens})`;
            }
        });
    }

    function renderizarCarrinho() {
        if (!drawerCarrinho) return;
        const drawerConteudo = drawerCarrinho.querySelector('.drawer-conteudo');
        if (!drawerConteudo) return;

        drawerConteudo.querySelectorAll('.carrinho-painel').forEach(p => {
            p.style.display = 'none';
        });

        let painelDinamico = drawerConteudo.querySelector('#painel-carrinho-js');
        if (!painelDinamico) {
            painelDinamico = document.createElement('div');
            painelDinamico.id = 'painel-carrinho-js';
            painelDinamico.style.cssText = 'display:flex; flex-direction:column; flex:1; overflow:hidden;';
            drawerConteudo.appendChild(painelDinamico);
        }

        if (carrinho.length === 0) {
            painelDinamico.innerHTML = `
                <div class="drawer-body vazio-centro">
                    <p class="vazio-titulo">Seu carrinho está vazio</p>
                    <p class="vazio-desc">Adicione produtos das ofertas para montar seu pedido.</p>
                    <button type="button" class="btn-simular" id="btn-voltar-loja">Explorar Produtos</button>
                </div>
            `;
            painelDinamico.querySelector('#btn-voltar-loja')?.addEventListener('click', fecharDrawerCarrinho);
            return;
        }

        let subtotal = 0;
        let economiaAtacado = 0;
        let totalUnidades = 0;

        const itensHTML = carrinho.map((item, idx) => {
            const ganhouAtacado = item.quantidade >= item.qtdMinima && item.precoAtacado < item.precoVarejo;
            const precoAplicado = ganhouAtacado ? item.precoAtacado : item.precoVarejo;
            const totalItem = precoAplicado * item.quantidade;

            subtotal += totalItem;
            totalUnidades += item.quantidade;

            if (ganhouAtacado) {
                economiaAtacado += (item.precoVarejo - item.precoAtacado) * item.quantidade;
            }

            const avisoAtacado = item.qtdMinima > 1
                ? (ganhouAtacado
                    ? `<small style="color:var(--cor-preco);font-size:11px;">✓ Desconto atacado aplicado!</small>`
                    : `<small style="color:var(--cor-destaque);font-size:11px;">A partir de ${item.qtdMinima} unid.: ${formatarMoeda(item.precoAtacado)}/un</small>`)
                : '';

            return `
                <div class="carrinho-item-card">
                    <img src="${item.imagem}" alt="${item.titulo}" class="carrinho-item-img">
                    <div class="carrinho-item-info">
                        <h4>${item.titulo}</h4>
                        <span class="carrinho-item-unit">${formatarMoeda(precoAplicado)} <small style="font-weight:normal;opacity:0.7;">/ unid.</small></span>
                        ${avisoAtacado}
                        <div class="carrinho-item-controles">
                            <div class="qtd-box">
                                <span class="qtd-btn" data-acao="diminuir" data-idx="${idx}">-</span>
                                <span>${item.quantidade}</span>
                                <span class="qtd-btn" data-acao="aumentar" data-idx="${idx}">+</span>
                            </div>
                            <span class="btn-remover" data-acao="remover" data-idx="${idx}">Remover</span>
                        </div>
                    </div>
                </div>
            `;
        }).join('');

        const faltaFrete = Math.max(0, META_FRETE_GRATIS - subtotal);
        const percentualFrete = Math.min(100, (subtotal / META_FRETE_GRATIS) * 100);
        const textoFrete = faltaFrete === 0
            ? `Parabéns! Você ganhou <strong>Frete Grátis</strong>!`
            : `Falta <strong>${formatarMoeda(faltaFrete)}</strong> para <strong>Frete Grátis</strong>`;

        const descontoCupom = cupomAtivo === 'BEMVINDO10' ? subtotal * 0.10 : 0;
        const frete = (faltaFrete === 0 || cupomAtivo === 'FRETEGRATIS') ? 0 : 12.90;
        const totalFinal = Math.max(0, subtotal - descontoCupom + frete);

        painelDinamico.innerHTML = `
            <div class="barra-frete">
                <div>${textoFrete}</div>
                <div class="progresso-frete">
                    <div class="progresso-preenchido" style="width: ${percentualFrete}%"></div>
                </div>
            </div>
            <div class="drawer-body">
                ${itensHTML}
                <div class="cupom-box">
                    <input type="text" id="input-cupom" placeholder="Cupom (BEMVINDO10)" value="${cupomAtivo || ''}">
                    <button type="button" class="btn-cupom" id="btn-aplicar-cupom">Aplicar</button>
                </div>
            </div>
            <div class="drawer-footer">
                <div class="resumo-linha">
                    <span>Subtotal (${totalUnidades} ${totalUnidades === 1 ? 'item' : 'itens'})</span>
                    <span>${formatarMoeda(subtotal)}</span>
                </div>
                ${economiaAtacado > 0 ? `<div class="resumo-linha"><span>Economia Atacado</span><span class="texto-verde">- ${formatarMoeda(economiaAtacado)}</span></div>` : ''}
                ${descontoCupom > 0 ? `<div class="resumo-linha"><span>Cupom (10% OFF)</span><span class="texto-verde">- ${formatarMoeda(descontoCupom)}</span></div>` : ''}
                <div class="resumo-linha">
                    <span>Entrega Grátis acima de R$ 90</span>
                    <span class="${frete === 0 ? 'texto-verde' : ''}">${frete === 0 ? 'GRÁTIS' : formatarMoeda(frete)}</span>
                </div>
                <div class="resumo-total">
                    <span>Total</span>
                    <strong>${formatarMoeda(totalFinal)}</strong>
                </div>
                <button type="button" class="btn-finalizar" id="btn-finalizar-compra">Finalizar Pedido</button>
                <a href="#" class="btn-continuar" id="btn-continuar-comprando">Continuar comprando</a>
            </div>
        `;

        painelDinamico.querySelectorAll('[data-acao]').forEach(btn => {
            btn.addEventListener('click', () => {
                const idx = parseInt(btn.dataset.idx, 10);
                const acao = btn.dataset.acao;
                if (acao === 'aumentar') carrinho[idx].quantidade += 1;
                if (acao === 'diminuir') {
                    carrinho[idx].quantidade -= 1;
                    if (carrinho[idx].quantidade <= 0) carrinho.splice(idx, 1);
                }
                if (acao === 'remover') carrinho.splice(idx, 1);
                salvarCarrinho();
            });
        });

        painelDinamico.querySelector('#btn-aplicar-cupom')?.addEventListener('click', () => {
            const codigo = painelDinamico.querySelector('#input-cupom').value.trim().toUpperCase();
            if (codigo === 'BEMVINDO10' || codigo === 'FRETEGRATIS') {
                cupomAtivo = codigo;
                alert(`Cupom ${codigo} aplicado com sucesso!`);
                renderizarCarrinho();
            } else {
                alert('Cupom inválido! Tente BEMVINDO10 ou FRETEGRATIS.');
            }
        });

        painelDinamico.querySelector('#btn-finalizar-compra')?.addEventListener('click', () => {
            alert(`Pedido finalizado com sucesso! Total: ${formatarMoeda(totalFinal)}.`);
            carrinho = [];
            cupomAtivo = null;
            salvarCarrinho();
            fecharDrawerCarrinho();
        });

        painelDinamico.querySelector('#btn-continuar-comprando')?.addEventListener('click', (e) => {
            e.preventDefault();
            fecharDrawerCarrinho();
        });
    }
    // =========================================================
    // 4. BARRA DE PESQUISA EM TEMPO REAL (.search-bar)
    // =========================================================
    const inputBusca = document.querySelector('.search-bar input');
    const btnBusca = document.querySelector('.search-bar button');
    const todosCards = document.querySelectorAll('.product-card');
    const todasSecoes = document.querySelectorAll('.shelf-section');

    function filtrarProdutos() {
        const termo = (inputBusca?.value || '').trim().toLowerCase();

        todosCards.forEach(card => {
            const titulo = card.querySelector('.product-title')?.textContent.toLowerCase() || '';
            card.style.display = (termo === '' || titulo.includes(termo)) ? (termo === '' ? '' : 'flex') : 'none';
        });

        todasSecoes.forEach(secao => {
            const temVisivel = Array.from(secao.querySelectorAll('.product-card')).some(
                c => c.style.display !== 'none'
            );
            secao.style.display = temVisivel ? '' : 'none';
        });
    }

    inputBusca?.addEventListener('input', filtrarProdutos);
    btnBusca?.addEventListener('click', (e) => {
        e.preventDefault();
        filtrarProdutos();
    });

    // =========================================================
    // 5. MODAL DE LOGIN E CADASTRO (.modal-login)
    // =========================================================
    const modalLogin = document.querySelector('.modal-login');
    const linksAbrirLogin = Array.from(document.querySelectorAll('.menu-lista a, a')).filter(
        a => a.textContent.trim().toLowerCase().startsWith('login') ||
             a.getAttribute('href')?.includes('modal-login')
    );
    const linksFecharLogin = document.querySelectorAll('.modal-login .btn-fechar, .modal-login .fundo-fechar');
    const formsLogin = document.querySelectorAll('.modal-login form');

    function abrirModalLogin() {
        if (modalLogin) modalLogin.style.display = 'flex';
    }

    function fecharModalLogin() {
        if (modalLogin) modalLogin.style.display = 'none';
        if (window.location.hash.includes('modal-login')) {
            history.replaceState(null, null, ' ');
        }
    }

    linksAbrirLogin.forEach(link => {
        link.addEventListener('click', (e) => {
            e.preventDefault();
            const usuarioSalvo = localStorage.getItem('mercado_usuario');
            if (usuarioSalvo) {
                if (confirm(`Conectado como ${usuarioSalvo}. Deseja sair da conta?`)) {
                    localStorage.removeItem('mercado_usuario');
                    atualizarUsuarioTopo();
                }
            } else {
                abrirModalLogin();
            }
        });
    });

    linksFecharLogin.forEach(link => {
        link.addEventListener('click', (e) => {
            e.preventDefault();
            fecharModalLogin();
        });
    });

    formsLogin.forEach(form => {
        form.addEventListener('submit', (e) => {
            e.preventDefault();
            const inputNome = form.querySelector('input[type="text"]');
            const inputEmail = form.querySelector('input[type="email"]');
            const nomeExibicao = inputNome?.value.trim() || inputEmail?.value.split('@')[0] || 'Cliente';

            localStorage.setItem('mercado_usuario', nomeExibicao);
            atualizarUsuarioTopo();
            fecharModalLogin();
            alert(`Bem-vindo(a), ${nomeExibicao}!`);
        });
    });

    function atualizarUsuarioTopo() {
        const usuario = localStorage.getItem('mercado_usuario');
        linksAbrirLogin.forEach(link => {
            link.textContent = usuario ? `Olá, ${usuario}` : 'Login';
        });
    }

    // =========================================================
    // 6. NEWSLETTER E FECHAMENTO COM TECLA ESC
    // =========================================================
    const formNewsletter = document.querySelector('.newsletter-form');
    formNewsletter?.addEventListener('submit', (e) => {
        e.preventDefault();
        const email = formNewsletter.querySelector('input[type="email"]')?.value.trim();
        if (!email) {
            alert('Por favor, informe um e-mail válido.');
            return;
        }
        alert(`E-mail ${email} cadastrado com sucesso nas promoções!`);
        formNewsletter.reset();
    });

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            fecharDrawerCarrinho();
            fecharModalLogin();
        }
    });

    atualizarContadorTopo();
    atualizarUsuarioTopo();
        // =========================================================
    // 7. BOTÃO "INÍCIO" (VOLTAR AO TOPO E LIMPAR BUSCA)
    // =========================================================
    const linksInicio = Array.from(document.querySelectorAll('.menu-lista a, a')).filter(
        a => a.textContent.trim().toLowerCase() === 'início' ||
             a.textContent.trim().toLowerCase() === 'inicio'
    );

    linksInicio.forEach(link => {
        link.addEventListener('click', (e) => {
            e.preventDefault();
            if (inputBusca && inputBusca.value !== '') {
                inputBusca.value = '';
                filtrarProdutos();
            }
            window.scrollTo({ top: 0, behavior: 'smooth' });
        });
    });
        // =========================================================
    // 8. ÍCONES NOS ATALHOS CIRCULARES E BANNER DE CUPOM
    // =========================================================
    const iconesCategorias = [
        { img: 'assents/img/chocolate.png', alt: 'Ofertas' },
        { img: 'assents/img/picanha.png', alt: 'Churrasco' },
        { img: 'assents/img/cerveja.png', alt: 'Bebidas' },
        { img: 'assents/img/panetone.png', alt: 'Confeitaria' },
        { img: 'assents/img/arroz.png', alt: 'Mercearia' },
        { img: 'assents/img/sabao-liquido.png', alt: 'Limpeza' }
    ];

    const circulos = document.querySelectorAll('.quick-circles .circle-img');
    circulos.forEach((circulo, index) => {
        if (iconesCategorias[index] && !circulo.querySelector('img')) {
            const img = document.createElement('img');
            img.src = iconesCategorias[index].img;
            img.alt = iconesCategorias[index].alt;
            circulo.appendChild(img);
        }
    });

    const quickCircles = document.querySelector('.quick-circles');
    if (quickCircles && !document.querySelector('.promo-banner')) {
        const banner = document.createElement('section');
        banner.className = 'promo-banner';
        banner.innerHTML = `
            <div class="promo-banner-texto">
                <h2><span>10% OFF</span> na sua primeira compra + <span>Frete Grátis</span> acima de R$ 90!</h2>
                <p>Aproveite os descontos progressivos de atacado em toda a loja e economize ainda mais.</p>
            </div>
            <div class="promo-banner-acao">
                <span class="cupom-codigo" id="codigo-banner">BEMVINDO10</span>
                <button type="button" class="btn-copiar-cupom" id="btn-copiar-cupom">Copiar Cupom</button>
            </div>
        `;
        quickCircles.insertAdjacentElement('afterend', banner);

        const btnCopiar = banner.querySelector('#btn-copiar-cupom');
        btnCopiar.addEventListener('click', () => {
            navigator.clipboard?.writeText('BEMVINDO10');
            cupomAtivo = 'BEMVINDO10';
            btnCopiar.textContent = '✓ Cupom Aplicado!';
            btnCopiar.style.backgroundColor = 'var(--cor-preco)';
            renderizarCarrinho();

            setTimeout(() => {
                btnCopiar.textContent = 'Copiar Cupom';
                btnCopiar.style.backgroundColor = '';
            }, 2200);
        });
    }
        // =========================================================
    // 9. BADGE NO MENU, BUSCA VAZIA E NOTIFICAÇÕES FLUTUANTES
    // =========================================================
    // 9.1. Toast Notification elegante
    const toastContainer = document.createElement('div');
    toastContainer.className = 'toast-container';
    document.body.appendChild(toastContainer);

    function mostrarToast(mensagem, tipo = 'sucesso') {
        const toast = document.createElement('div');
        toast.className = `toast-msg ${tipo === 'erro' ? 'erro' : ''}`;
        toast.textContent = mensagem;
        toastContainer.appendChild(toast);

        setTimeout(() => {
            toast.style.opacity = '0';
            toast.style.transform = 'translateY(10px)';
            toast.style.transition = 'all 0.25s ease';
            setTimeout(() => toast.remove(), 250);
        }, 3000);
    }

    // 9.2. Badge contador no botão do menu (3 barrinhas)
    const botaoMenu = document.querySelector('.botao-menu');
    let menuBadge = null;
    if (botaoMenu) {
        menuBadge = document.createElement('span');
        menuBadge.className = 'menu-badge';
        menuBadge.textContent = '0';
        botaoMenu.appendChild(menuBadge);
    }

    function sincronizarBadgeMenu() {
        if (!menuBadge) return;
        const total = carrinho.reduce((acc, item) => acc + item.quantidade, 0);
        menuBadge.textContent = total;
        menuBadge.style.display = total > 0 ? 'flex' : 'none';
    }

    // Observa mudanças no carrinho para manter o badge do menu sempre atualizado
    const salvarOriginal = salvarCarrinho;
    salvarCarrinho = function() {
        salvarOriginal();
        sincronizarBadgeMenu();
    };
    sincronizarBadgeMenu();

    // 9.3. Aviso de "Nenhum produto encontrado" na busca
    const containerPrincipal = document.querySelector('.conteudo-principal');
    const boxBuscaVazia = document.createElement('div');
    boxBuscaVazia.className = 'busca-vazia-box';
    boxBuscaVazia.innerHTML = `
        <h3 id="titulo-busca-vazia">Nenhum produto encontrado</h3>
        <p>Não encontramos itens com esse nome. Tente buscar por outro termo ou explore nossas ofertas.</p>
        <button type="button" class="btn-limpar-busca" id="btn-limpar-busca">Limpar Busca</button>
    `;
    if (containerPrincipal) {
        containerPrincipal.appendChild(boxBuscaVazia);
    }

    boxBuscaVazia.querySelector('#btn-limpar-busca')?.addEventListener('click', () => {
        if (inputBusca) {
            inputBusca.value = '';
            filtrarProdutos();
            inputBusca.focus();
        }
    });

    // Estende a busca para mostrar/esconder o aviso de busca vazia
    const filtrarOriginal = filtrarProdutos;
    filtrarProdutos = function() {
        filtrarOriginal();
        const algumaSecaoVisivel = Array.from(todasSecoes).some(s => s.style.display !== 'none');
        const termo = (inputBusca?.value || '').trim();
        if (!algumaSecaoVisivel && termo !== '') {
            boxBuscaVazia.querySelector('#titulo-busca-vazia').textContent = `Nenhum produto encontrado para "${termo}"`;
            boxBuscaVazia.style.display = 'flex';
        } else {
            boxBuscaVazia.style.display = 'none';
        }
    };

    // 9.4. Botão "Produtos" no menu (rola até as ofertas e expande todas as prateleiras)
    const linksProdutos = Array.from(document.querySelectorAll('.menu-lista a, a')).filter(
        a => a.textContent.trim().toLowerCase() === 'produtos'
    );
    linksProdutos.forEach(link => {
        link.addEventListener('click', (e) => {
            e.preventDefault();
            document.querySelectorAll('.toggle-ver-mais').forEach(chk => chk.checked = true);
            const primeiraSecao = document.querySelector('.shelf-section');
            if (primeiraSecao) {
                primeiraSecao.scrollIntoView({ behavior: 'smooth' });
            }
            mostrarToast('Exibindo todos os 36 produtos da loja!');
        });
    });

    // Substitui os alerts nativos pelos Toasts flutuantes
    window.alert = function(msg) {
        const ehErro = String(msg).toLowerCase().includes('inválido') || String(msg).toLowerCase().includes('informe');
        mostrarToast(msg, ehErro ? 'erro' : 'sucesso');
    };
});
