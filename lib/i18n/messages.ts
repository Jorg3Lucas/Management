import { DEFAULT_LOCALE, type Locale } from "./locales";

/**
 * Mensagens das server actions (avisos de sucesso/erro no topo das páginas).
 * Ficam indexadas pelo texto em português para não precisar de uma chave em
 * cada `redirect`. Texto fora do mapa cai no próprio português.
 */
type Vars = Record<string, string | number>;

const en: Record<string, string> = {
  "Ação inválida.": "Invalid action.",
  "Apenas quem administra o servidor pode mexer nos salários.": "Only server managers can change salaries.",
  "Clã aliado inválido ou sem permissão para editar o servidor.":
    "Invalid allied clan or no permission to edit the server.",
  "Clã ou servidor inválido.": "Invalid clan or server.",
  "Coeficiente inválido.": "Invalid coefficient.",
  "Coeficientes e poderes mínimos atualizados.": "Coefficients and minimum power updated.",
  "Coeficientes recalculados pelo poder: {changed} de {total} jogador(es) ajustado(s).":
    "Coefficients recalculated from power: {changed} of {total} player(s) adjusted.",
  "Todos os coeficientes já estavam de acordo com o poder: {total} jogador(es) conferido(s).":
    "All coefficients already matched the power: {total} player(s) checked.",
  "Cor inválida.": "Invalid color.",
  "Dados do jogador atualizados.": "Player data updated.",
  "Data de fim inválida.": "Invalid end date.",
  "Divisão da pedra inválida.": "Invalid stone split.",
  "Doação atualizada.": "Donation updated.",
  "Encontro inválido ou sem permissão para removê-lo.": "Invalid encounter or no permission to remove it.",
  "Encontro removido junto com as presenças dele.": "Encounter removed along with its attendance.",
  "Escolha clãs diferentes para mesclar.": "Pick different clans to merge.",
  "Essa guerra já está encerrada.": "That war is already closed.",
  "Esse usuário já existe.": "That username already exists.",
  "Este personagem ainda não está ligado a um jogador.": "This character is not linked to a player yet.",
  "Guerra encerrada.": "War closed.",
  "Guerra iniciada. O tempo está sendo contado.": "War started. Time is being counted.",
  "Guerra não encontrada.": "War not found.",
  "Guerra registrada e encerrada.": "War recorded and closed.",
  "Há um prêmio inválido na seleção.": "There is an invalid prize in the selection.",
  "Informe o início da guerra.": "Enter the war start.",
  "Informe o início e o fim da semana.": "Enter the week start and end.",
  "Informe o nome de exibição.": "Enter the display name.",
  "Informe o nome do lançamento.": "Enter the entry name.",
  "Informe o nome do personagem.": "Enter the character name.",
  "Informe um nome de time com pelo menos 2 caracteres.": "Enter a team name with at least 2 characters.",
  "Informe um poder válido.": "Enter a valid power.",
  "Informe um valor válido.": "Enter a valid amount.",
  "Já existe outro personagem com esse nome no servidor.":
    "Another character with that name already exists on the server.",
  "Já existe um personagem com esse nome neste servidor.":
    "A character with that name already exists on this server.",
  "Já existe um time com esse nome neste servidor.": "A team with that name already exists on this server.",
  "Já existe uma semana começando nesse dia.": "A week starting on that day already exists.",
  "Jogador não encontrado neste servidor.": "Player not found on this server.",
  "Jogador não está no elenco desta semana.": "The player is not in this week's roster.",
  "Jogador removido do elenco.": "Player removed from the roster.",
  "Lançamento não encontrado.": "Entry not found.",
  "Membro inválido para este clã.": "Invalid member for this clan.",
  "Não foi possível criar a semana.": "Could not create the week.",
  "Não foi possível criar o time.": "Could not create the team.",
  "Não foi possível criar o usuário.": "Could not create the user.",
  "Não foi possível cadastrar o personagem.": "Could not create the character.",
  "Não foi possível salvar o time do personagem.": "Could not save the character's team.",
  "Não foi possível salvar.": "Could not save.",
  "Nenhum jogador novo para adicionar.": "No new player to add.",
  "Nenhum servidor com dono definido.": "No server with an owner set.",
  "Nenhum servidor está com a sincronização ativada.": "No server has sync enabled.",
  "O fim precisa ser depois do início.": "The end must be after the start.",
  "O início da guerra está no futuro. Ajuste o registro.": "The war start is in the future. Fix the record.",
  "O nome não pode ficar vazio.": "The name cannot be empty.",
  "O time escolhido não pertence a este servidor.": "The chosen team does not belong to this server.",
  "Pagamento do jogador atualizado.": "Player payment updated.",
  "Papel inválido.": "Invalid role.",
  "Percentual inválido.": "Invalid percentage.",
  "Perfil atualizado.": "Profile updated.",
  "Personagem cadastrado manualmente.": "Character created manually.",
  "Personagem não encontrado.": "Character not found.",
  "Postura inválida.": "Invalid stance.",
  "Precisa existir pelo menos um administrador ativo.": "There must be at least one active administrator.",
  "Preferência inválida.": "Invalid preference.",
  "Percentuais inválidos: escolha 0/25/50/75/100 e a soma não pode passar de 100%.":
    "Invalid percentages: pick 0/25/50/75/100 and the sum cannot exceed 100%.",
  "Produção vai nos três espaços de vale; aqui entram só custos.":
    "Production goes in the three vale slots; only costs go here.",
  "Registro de guerra removido.": "War record removed.",
  "Seleção de presenças inválida.": "Invalid attendance selection.",
  "Seleção inválida.": "Invalid selection.",
  "Selecione ao menos um jogador.": "Select at least one player.",
  "Selecione dois clãs válidos.": "Select two valid clans.",
  "Sem permissão de edição neste servidor.": "No edit permission on this server.",
  "Sem permissão para alterar este registro.": "No permission to change this record.",
  "Sem permissão para criar times neste servidor.": "No permission to create teams on this server.",
  "Sem permissão para definir a postura dos clãs neste servidor.":
    "No permission to set clan stances on this server.",
  "Sem permissão para definir este servidor casa.": "No permission to set this home server.",
  "Sem permissão para editar times neste servidor.": "No permission to edit teams on this server.",
  "Sem permissão para remover times neste servidor.": "No permission to remove teams on this server.",
  "Sem permissão para vincular clãs a times neste servidor.":
    "No permission to link clans to teams on this server.",
  "Sem permissão para vincular jogadores aos clãs neste servidor.":
    "No permission to link players to clans on this server.",
  "Semana não encontrada.": "Week not found.",
  "Senha redefinida. Sessões antigas foram encerradas.": "Password reset. Old sessions were ended.",
  "Servidor da guerra inválido ou sem acesso.": "Invalid war server or no access.",
  "Servidor inválido ou sem permissão de edição.": "Invalid server or no edit permission.",
  "Servidor inválido ou sem permissão para administrá-lo.": "Invalid server or no permission to manage it.",
  "Servidor inválido ou sem permissão para distribuir o prêmio.":
    "Invalid server or no permission to distribute the prize.",
  "Servidor inválido ou sem permissão para marcar presenças.":
    "Invalid server or no permission to mark attendance.",
  "Servidor inválido ou sem permissão para registrar encontros.":
    "Invalid server or no permission to record encounters.",
  "Servidor inválido.": "Invalid server.",
  "Servidor não encontrado.": "Server not found.",
  "Time inválido.": "Invalid team.",
  "Tipo de guerra inválido.": "Invalid war type.",
  "Usuário desativado.": "User disabled.",
  "Usuário deve ter de 3 a 32 caracteres: letras, números, ponto, hífen ou _.":
    "The username must be 3–32 characters: letters, numbers, dot, hyphen or _.",
  "Usuário não encontrado.": "User not found.",
  "Usuário reativado.": "User reactivated.",
  "Vale inválido.": "Invalid vale.",
  "Você não pode alterar o seu próprio papel.": "You cannot change your own role.",
  "Você não pode desativar o seu próprio usuário.": "You cannot disable your own user.",
  "Acessos removidos. O usuário não verá nenhum servidor.":
    "Access removed. The user will see no server.",
  "A seleção inclui um encontro que não é desta semana do servidor.":
    "The selection includes an encounter that is not from this server's week.",
  "A seleção inclui um jogador que não é dos clãs aliados deste servidor.":
    "The selection includes a player that is not from this server's allied clans.",
  "A seleção inclui um membro que não é dos clãs aliados deste servidor.":
    "The selection includes a member that is not from this server's allied clans.",
  "Cada membro só pode receber um baú de cada raridade.":
    "Each member can receive only one chest of each rarity.",
  "Informe um horário válido (HH:MM) para o encontro.": "Enter a valid time (HH:MM) for the encounter.",
  "Informe uma data válida para o encontro.": "Enter a valid date for the encounter.",
  "A senha precisa ter pelo menos 8 caracteres.": "The password must be at least 8 characters.",
  "A senha é longa demais.": "The password is too long.",
  "Plano de {clan} salvo.": "{clan}'s plan saved.",
  "{clan}: postura removida.": "{clan}: stance removed.",
  "{clan}: {stance}.": "{clan}: {stance}.",
  "{player} não está em {clan}.": "{player} is not in {clan}.",
  "{player} saiu de {clan}.": "{player} left {clan}.",
  "{player} já está em {clan}.": "{player} is already in {clan}.",
  "{player} vinculado a {clan}.": "{player} linked to {clan}.",
  "{clan} agora está em {team}.": "{clan} is now in {team}.",
  "{clan} sem time.": "{clan} without a team.",
  "Usuário {username} criado. Defina os servidores liberados abaixo.":
    "User {username} created. Set the granted servers below.",
  "Custo lançado: {name}.": "Cost added: {name}.",
  "Custo lançado: {name}. Registrado também na gestão do castelo.":
    "Cost added: {name}. Also recorded in castle management.",
  "{vale} limpo.": "{vale} cleared.",
  "{vale} salvo.": "{vale} saved.",
  "Lançamento removido: {name}.": "Entry removed: {name}.",
  "Time {name} criado.": "Team {name} created.",
  "Time {name} atualizado.": "Team {name} updated.",
  "Time {team} removido.": "Team {team} removed.",
  "Servidor casa definido: {server}.": "Home server set: {server}.",
  "Encontro de {date} às {time} registrado.": "Encounter on {date} at {time} recorded.",
  "{source} agora é tratado como {target}: {count} personagem(ns) reapontado(s).":
    "{source} is now treated as {target}: characters repointed: {count}.",
  "Servidores liberados: {count}.": "Granted servers: {count}.",
  "Servidores com dono definido: {count}.": "Servers with an owner set: {count}.",
  "Jogadores adicionados ao elenco: {count}.": "Players added to the roster: {count}.",
  "Aliados adicionados ao elenco: {count}.": "Allies added to the roster: {count}.",
  "Semana criada com {count} jogadores dos clãs aliados no elenco.":
    "Week created with {count} allied players in the roster.",
  "Semana criada. Nenhum jogador aliado encontrado para o elenco.":
    "Week created. No allied player found for the roster.",
  "Semana removida com produção, custos e elenco.": "Week removed with production, costs and roster.",
  "{label}: sincronização ativada.": "{label}: sync enabled.",
  "{label}: sincronização desativada.": "{label}: sync disabled.",
  "Servidores com falha: {failed}. {detail}": "Servers failed: {failed}. {detail}",
  "Informe o valor do {vale}.": "Enter the {vale} amount.",
  "Coeficiente da faixa {tier} inválido.": "Invalid coefficient for tier {tier}.",
  "Poder mínimo da faixa {tier} inválido.": "Invalid minimum power for tier {tier}.",
  "Baú de {month} salvo: {chests} baú(s) para {members} membro(s). Custo de {gold} gold lançado na gestão do castelo.":
    "Chests for {month} saved: chests {chests} · members {members}. Cost of {gold} gold recorded in castle management.",
  "Servidor inválido ou sem permissão para gerenciar os recursos.":
    "Invalid server or no permission to manage the resources.",
  "Lançamento inválido.": "Invalid entry.",
  "Informe apenas valores positivos em darksteel e gold.":
    "Enter only positive darksteel and gold amounts.",
  "Informe darksteel ou gold no lançamento.": "Enter darksteel or gold in the entry.",
  "Valor acima do limite permitido.": "Amount above the allowed limit.",
  "Lançamento não encontrado neste mês.": "Entry not found in this month.",
  "Lançamento adicionado em {month}: {darksteel} darksteel e {gold} gold.":
    "Entry added in {month}: {darksteel} darksteel and {gold} gold.",
  "Lançamento atualizado em {month}.": "Entry updated in {month}.",
  "Lançamento removido de {month}.": "Entry removed from {month}.",
  "falha ao sincronizar.": "sync failed.",
  "ranking vazio.": "empty ranking.",
  "{label}: {read} jogadores lidos, {created} novos, {updated} atualizados.":
    "{label}: {read} players read, {created} new, {updated} updated.",
  "Servidores sincronizados: {count} · novos: {created} · atualizados: {updated}.":
    "Servers synced: {count} · new: {created} · updated: {updated}.",
  "Selecione um jogador do ranking geral do jogo.": "Select a player from the game's overall ranking.",
  "Jogador não encontrado no ranking geral do jogo.": "Player not found in the game's overall ranking.",
  "Esse jogador é deste servidor: marque a presença dele na tabela acima.":
    "That player belongs to this server: mark their attendance in the table above.",
  "Esse jogador já está no bloco custom.": "That player is already in the custom block.",
  "Não foi possível adicionar o membro.": "Could not add the member.",
  "Servidor inválido ou sem permissão para montar o bloco custom.":
    "Invalid server or no permission to build the custom block.",
  "Sem permissão para mexer no bloco custom deste servidor.":
    "No permission to change this server's custom block.",
  "Membro inválido ou sem permissão para removê-lo.": "Invalid member or no permission to remove it.",
  "Membro removido do bloco custom junto com as presenças dele.":
    "Member removed from the custom block along with their attendance.",
  "{name} entrou no bloco custom.": "{name} joined the custom block.",
  "Presenças do bloco custom salvas: {marks} em {fights} encontro(s).":
    "Custom block attendance saved: {marks} in {fights} encounter(s).",
  "A seleção inclui um membro que não está no bloco custom deste servidor.":
    "The selection includes a member that is not in this server's custom block.",
  "Pagamento do jogador marcado como pago.": "Player payment marked as paid.",
  "Pagamento do jogador marcado como pendente.": "Player payment marked as pending.",
  "Membro inválido.": "Invalid member.",
  "Membro não tem baú neste mês.": "The member has no chest this month.",
  "Baús de {name} marcados como entregues.": "{name}'s chests marked as delivered.",
  "Entrega dos baús de {name} desmarcada.": "{name}'s chest delivery unmarked.",
  "Escolha um membro de outro clã aliado.": "Pick a member from another allied clan.",
  "Esse membro não é convidado deste plano.": "That member is not a guest of this plan.",
  "{name} entrou na CE de {clan} como convidado.": "{name} joined {clan}'s CE as a guest.",
  "Convidado removido da CE de {clan}.": "Guest removed from {clan}'s CE.",
  "Esse personagem já joga neste servidor.": "That character already plays on this server.",
  "Não foi possível adicionar o personagem ao time.": "Could not add the character to the team.",
  "{name} entrou no time de {server}.": "{name} joined the {server} team.",
  "{name} saiu do time de {server}.": "{name} left the {server} team.",
  "Token do bot gerado. Copie e coloque em SALARY_BRIDGE_TOKEN no .env do bot.": "Bot token generated. Copy it into SALARY_BRIDGE_TOKEN in the bot .env.",
  "Token do bot revogado.": "Bot token revoked.",
};

const es: Record<string, string> = {
  "Ação inválida.": "Acción inválida.",
  "Apenas quem administra o servidor pode mexer nos salários.":
    "Solo quien administra el servidor puede tocar los salarios.",
  "Clã aliado inválido ou sem permissão para editar o servidor.":
    "Clan aliado inválido o sin permiso para editar el servidor.",
  "Clã ou servidor inválido.": "Clan o servidor inválido.",
  "Coeficiente inválido.": "Coeficiente inválido.",
  "Coeficientes e poderes mínimos atualizados.": "Coeficientes y poderes mínimos actualizados.",
  "Coeficientes recalculados pelo poder: {changed} de {total} jogador(es) ajustado(s).":
    "Coeficientes recalculados según el poder: {changed} de {total} jugador(es) ajustado(s).",
  "Todos os coeficientes já estavam de acordo com o poder: {total} jogador(es) conferido(s).":
    "Todos los coeficientes ya coincidían con el poder: {total} jugador(es) revisado(s).",
  "Cor inválida.": "Color inválido.",
  "Dados do jogador atualizados.": "Datos del jugador actualizados.",
  "Data de fim inválida.": "Fecha de fin inválida.",
  "Divisão da pedra inválida.": "División de la piedra inválida.",
  "Doação atualizada.": "Donación actualizada.",
  "Encontro inválido ou sem permissão para removê-lo.": "Encuentro inválido o sin permiso para eliminarlo.",
  "Encontro removido junto com as presenças dele.": "Encuentro eliminado junto con sus presencias.",
  "Escolha clãs diferentes para mesclar.": "Elige clanes diferentes para fusionar.",
  "Essa guerra já está encerrada.": "Esa guerra ya está finalizada.",
  "Esse usuário já existe.": "Ese usuario ya existe.",
  "Este personagem ainda não está ligado a um jogador.":
    "Este personaje aún no está vinculado a un jugador.",
  "Guerra encerrada.": "Guerra finalizada.",
  "Guerra iniciada. O tempo está sendo contado.": "Guerra iniciada. El tiempo se está contando.",
  "Guerra não encontrada.": "Guerra no encontrada.",
  "Guerra registrada e encerrada.": "Guerra registrada y finalizada.",
  "Há um prêmio inválido na seleção.": "Hay un premio inválido en la selección.",
  "Informe o início da guerra.": "Indica el inicio de la guerra.",
  "Informe o início e o fim da semana.": "Indica el inicio y el fin de la semana.",
  "Informe o nome de exibição.": "Indica el nombre visible.",
  "Informe o nome do lançamento.": "Indica el nombre del registro.",
  "Informe o nome do personagem.": "Indica el nombre del personaje.",
  "Informe um nome de time com pelo menos 2 caracteres.":
    "Indica un nombre de equipo de al menos 2 caracteres.",
  "Informe um poder válido.": "Indica un poder válido.",
  "Informe um valor válido.": "Indica un valor válido.",
  "Já existe outro personagem com esse nome no servidor.":
    "Ya existe otro personaje con ese nombre en el servidor.",
  "Já existe um personagem com esse nome neste servidor.":
    "Ya existe un personaje con ese nombre en este servidor.",
  "Já existe um time com esse nome neste servidor.": "Ya existe un equipo con ese nombre en este servidor.",
  "Já existe uma semana começando nesse dia.": "Ya existe una semana que empieza ese día.",
  "Jogador não encontrado neste servidor.": "Jugador no encontrado en este servidor.",
  "Jogador não está no elenco desta semana.": "El jugador no está en la plantilla de esta semana.",
  "Jogador removido do elenco.": "Jugador quitado de la plantilla.",
  "Lançamento não encontrado.": "Registro no encontrado.",
  "Membro inválido para este clã.": "Miembro inválido para este clan.",
  "Não foi possível criar a semana.": "No se pudo crear la semana.",
  "Não foi possível criar o time.": "No se pudo crear el equipo.",
  "Não foi possível criar o usuário.": "No se pudo crear el usuario.",
  "Não foi possível cadastrar o personagem.": "No se pudo registrar el personaje.",
  "Não foi possível salvar o time do personagem.": "No se pudo guardar el equipo del personaje.",
  "Não foi possível salvar.": "No se pudo guardar.",
  "Nenhum jogador novo para adicionar.": "Ningún jugador nuevo para añadir.",
  "Nenhum servidor com dono definido.": "Ningún servidor con dueño definido.",
  "Nenhum servidor está com a sincronização ativada.": "Ningún servidor tiene la sincronización activada.",
  "O fim precisa ser depois do início.": "El fin debe ser posterior al inicio.",
  "O início da guerra está no futuro. Ajuste o registro.":
    "El inicio de la guerra está en el futuro. Ajusta el registro.",
  "O nome não pode ficar vazio.": "El nombre no puede quedar vacío.",
  "O time escolhido não pertence a este servidor.": "El equipo elegido no pertenece a este servidor.",
  "Pagamento do jogador atualizado.": "Pago del jugador actualizado.",
  "Papel inválido.": "Rol inválido.",
  "Percentual inválido.": "Porcentaje inválido.",
  "Perfil atualizado.": "Perfil actualizado.",
  "Personagem cadastrado manualmente.": "Personaje registrado manualmente.",
  "Personagem não encontrado.": "Personaje no encontrado.",
  "Postura inválida.": "Postura inválida.",
  "Precisa existir pelo menos um administrador ativo.":
    "Debe existir al menos un administrador activo.",
  "Preferência inválida.": "Preferencia inválida.",
  "Percentuais inválidos: escolha 0/25/50/75/100 e a soma não pode passar de 100%.":
    "Porcentajes inválidos: elige 0/25/50/75/100 y la suma no puede pasar de 100%.",
  "Produção vai nos três espaços de vale; aqui entram só custos.":
    "La producción va en los tres huecos de valle; aquí solo entran costes.",
  "Registro de guerra removido.": "Registro de guerra eliminado.",
  "Seleção de presenças inválida.": "Selección de presencias inválida.",
  "Seleção inválida.": "Selección inválida.",
  "Selecione ao menos um jogador.": "Selecciona al menos un jugador.",
  "Selecione dois clãs válidos.": "Selecciona dos clanes válidos.",
  "Sem permissão de edição neste servidor.": "Sin permiso de edición en este servidor.",
  "Sem permissão para alterar este registro.": "Sin permiso para cambiar este registro.",
  "Sem permissão para criar times neste servidor.": "Sin permiso para crear equipos en este servidor.",
  "Sem permissão para definir a postura dos clãs neste servidor.":
    "Sin permiso para definir la postura de los clanes en este servidor.",
  "Sem permissão para definir este servidor casa.": "Sin permiso para definir este servidor casa.",
  "Sem permissão para editar times neste servidor.": "Sin permiso para editar equipos en este servidor.",
  "Sem permissão para remover times neste servidor.": "Sin permiso para eliminar equipos en este servidor.",
  "Sem permissão para vincular clãs a times neste servidor.":
    "Sin permiso para vincular clanes a equipos en este servidor.",
  "Sem permissão para vincular jogadores aos clãs neste servidor.":
    "Sin permiso para vincular jugadores a los clanes en este servidor.",
  "Semana não encontrada.": "Semana no encontrada.",
  "Senha redefinida. Sessões antigas foram encerradas.":
    "Contraseña restablecida. Las sesiones antiguas se cerraron.",
  "Servidor da guerra inválido ou sem acesso.": "Servidor de la guerra inválido o sin acceso.",
  "Servidor inválido ou sem permissão de edição.": "Servidor inválido o sin permiso de edición.",
  "Servidor inválido ou sem permissão para administrá-lo.":
    "Servidor inválido o sin permiso para administrarlo.",
  "Servidor inválido ou sem permissão para distribuir o prêmio.":
    "Servidor inválido o sin permiso para repartir el premio.",
  "Servidor inválido ou sem permissão para marcar presenças.":
    "Servidor inválido o sin permiso para marcar presencias.",
  "Servidor inválido ou sem permissão para registrar encontros.":
    "Servidor inválido o sin permiso para registrar encuentros.",
  "Servidor inválido.": "Servidor inválido.",
  "Servidor não encontrado.": "Servidor no encontrado.",
  "Time inválido.": "Equipo inválido.",
  "Tipo de guerra inválido.": "Tipo de guerra inválido.",
  "Usuário desativado.": "Usuario desactivado.",
  "Usuário deve ter de 3 a 32 caracteres: letras, números, ponto, hífen ou _.":
    "El usuario debe tener de 3 a 32 caracteres: letras, números, punto, guion o _.",
  "Usuário não encontrado.": "Usuario no encontrado.",
  "Usuário reativado.": "Usuario reactivado.",
  "Vale inválido.": "Valle inválido.",
  "Você não pode alterar o seu próprio papel.": "No puedes cambiar tu propio rol.",
  "Você não pode desativar o seu próprio usuário.": "No puedes desactivar tu propio usuario.",
  "Acessos removidos. O usuário não verá nenhum servidor.":
    "Accesos eliminados. El usuario no verá ningún servidor.",
  "A seleção inclui um encontro que não é desta semana do servidor.":
    "La selección incluye un encuentro que no es de esta semana del servidor.",
  "A seleção inclui um jogador que não é dos clãs aliados deste servidor.":
    "La selección incluye un jugador que no es de los clanes aliados de este servidor.",
  "A seleção inclui um membro que não é dos clãs aliados deste servidor.":
    "La selección incluye un miembro que no es de los clanes aliados de este servidor.",
  "Cada membro só pode receber um baú de cada raridade.":
    "Cada miembro solo puede recibir un cofre de cada rareza.",
  "Informe um horário válido (HH:MM) para o encontro.": "Indica una hora válida (HH:MM) para el encuentro.",
  "Informe uma data válida para o encontro.": "Indica una fecha válida para el encuentro.",
  "A senha precisa ter pelo menos 8 caracteres.": "La contraseña debe tener al menos 8 caracteres.",
  "A senha é longa demais.": "La contraseña es demasiado larga.",
  "Plano de {clan} salvo.": "Plan de {clan} guardado.",
  "{clan}: postura removida.": "{clan}: postura quitada.",
  "{clan}: {stance}.": "{clan}: {stance}.",
  "{player} não está em {clan}.": "{player} no está en {clan}.",
  "{player} saiu de {clan}.": "{player} salió de {clan}.",
  "{player} já está em {clan}.": "{player} ya está en {clan}.",
  "{player} vinculado a {clan}.": "{player} vinculado a {clan}.",
  "{clan} agora está em {team}.": "{clan} ahora está en {team}.",
  "{clan} sem time.": "{clan} sin equipo.",
  "Usuário {username} criado. Defina os servidores liberados abaixo.":
    "Usuario {username} creado. Define los servidores liberados abajo.",
  "Custo lançado: {name}.": "Coste registrado: {name}.",
  "Custo lançado: {name}. Registrado também na gestão do castelo.":
    "Coste registrado: {name}. También registrado en la gestión del castillo.",
  "{vale} limpo.": "{vale} limpiado.",
  "{vale} salvo.": "{vale} guardado.",
  "Lançamento removido: {name}.": "Registro eliminado: {name}.",
  "Time {name} criado.": "Equipo {name} creado.",
  "Time {name} atualizado.": "Equipo {name} actualizado.",
  "Time {team} removido.": "Equipo {team} eliminado.",
  "Servidor casa definido: {server}.": "Servidor casa definido: {server}.",
  "Encontro de {date} às {time} registrado.": "Encuentro del {date} a las {time} registrado.",
  "{source} agora é tratado como {target}: {count} personagem(ns) reapontado(s).":
    "{source} ahora se trata como {target}: personajes reasignados: {count}.",
  "Servidores liberados: {count}.": "Servidores liberados: {count}.",
  "Servidores com dono definido: {count}.": "Servidores con dueño definido: {count}.",
  "Jogadores adicionados ao elenco: {count}.": "Jugadores añadidos a la plantilla: {count}.",
  "Aliados adicionados ao elenco: {count}.": "Aliados añadidos a la plantilla: {count}.",
  "Semana criada com {count} jogadores dos clãs aliados no elenco.":
    "Semana creada con {count} jugadores de los clanes aliados en la plantilla.",
  "Semana criada. Nenhum jogador aliado encontrado para o elenco.":
    "Semana creada. Ningún jugador aliado encontrado para la plantilla.",
  "Semana removida com produção, custos e elenco.": "Semana eliminada con producción, costes y plantilla.",
  "{label}: sincronização ativada.": "{label}: sincronización activada.",
  "{label}: sincronização desativada.": "{label}: sincronización desactivada.",
  "Servidores com falha: {failed}. {detail}": "Servidores con fallo: {failed}. {detail}",
  "Informe o valor do {vale}.": "Indica el valor del {vale}.",
  "Coeficiente da faixa {tier} inválido.": "Coeficiente inválido para la franja {tier}.",
  "Poder mínimo da faixa {tier} inválido.": "Poder mínimo inválido para la franja {tier}.",
  "Baú de {month} salvo: {chests} baú(s) para {members} membro(s). Custo de {gold} gold lançado na gestão do castelo.":
    "Cofres de {month} guardados: cofres {chests} · miembros {members}. Coste de {gold} gold registrado en la gestión del castillo.",
  "Servidor inválido ou sem permissão para gerenciar os recursos.":
    "Servidor inválido o sin permiso para gestionar los recursos.",
  "Lançamento inválido.": "Movimiento inválido.",
  "Informe apenas valores positivos em darksteel e gold.":
    "Introduce solo valores positivos en darksteel y gold.",
  "Informe darksteel ou gold no lançamento.": "Introduce darksteel o gold en el movimiento.",
  "Valor acima do limite permitido.": "Valor por encima del límite permitido.",
  "Lançamento não encontrado neste mês.": "Movimiento no encontrado en este mes.",
  "Lançamento adicionado em {month}: {darksteel} darksteel e {gold} gold.":
    "Movimiento añadido en {month}: {darksteel} darksteel y {gold} gold.",
  "Lançamento atualizado em {month}.": "Movimiento actualizado en {month}.",
  "Lançamento removido de {month}.": "Movimiento eliminado de {month}.",
  "falha ao sincronizar.": "fallo al sincronizar.",
  "ranking vazio.": "ranking vacío.",
  "{label}: {read} jogadores lidos, {created} novos, {updated} atualizados.":
    "{label}: {read} jugadores leídos, {created} nuevos, {updated} actualizados.",
  "Servidores sincronizados: {count} · novos: {created} · atualizados: {updated}.":
    "Servidores sincronizados: {count} · nuevos: {created} · actualizados: {updated}.",
  "Selecione um jogador do ranking geral do jogo.":
    "Selecciona un jugador de la clasificación general del juego.",
  "Jogador não encontrado no ranking geral do jogo.":
    "Jugador no encontrado en la clasificación general del juego.",
  "Esse jogador é deste servidor: marque a presença dele na tabela acima.":
    "Ese jugador es de este servidor: marca su presencia en la tabla de arriba.",
  "Esse jogador já está no bloco custom.": "Ese jugador ya está en el bloque custom.",
  "Não foi possível adicionar o membro.": "No fue posible añadir al miembro.",
  "Servidor inválido ou sem permissão para montar o bloco custom.":
    "Servidor inválido o sin permiso para armar el bloque custom.",
  "Sem permissão para mexer no bloco custom deste servidor.":
    "Sin permiso para tocar el bloque custom de este servidor.",
  "Membro inválido ou sem permissão para removê-lo.": "Miembro inválido o sin permiso para quitarlo.",
  "Membro removido do bloco custom junto com as presenças dele.":
    "Miembro quitado del bloque custom junto con sus presencias.",
  "{name} entrou no bloco custom.": "{name} entró en el bloque custom.",
  "Presenças do bloco custom salvas: {marks} em {fights} encontro(s).":
    "Presencias del bloque custom guardadas: {marks} en {fights} encuentro(s).",
  "A seleção inclui um membro que não está no bloco custom deste servidor.":
    "La selección incluye un miembro que no está en el bloque custom de este servidor.",
  "Pagamento do jogador marcado como pago.": "Pago del jugador marcado como pagado.",
  "Pagamento do jogador marcado como pendente.": "Pago del jugador marcado como pendiente.",
  "Membro inválido.": "Miembro inválido.",
  "Membro não tem baú neste mês.": "El miembro no tiene cofre este mes.",
  "Baús de {name} marcados como entregues.": "Cofres de {name} marcados como entregados.",
  "Entrega dos baús de {name} desmarcada.": "Entrega de los cofres de {name} desmarcada.",
  "Escolha um membro de outro clã aliado.": "Elige un miembro de otro clan aliado.",
  "Esse membro não é convidado deste plano.": "Ese miembro no es invitado de este plan.",
  "{name} entrou na CE de {clan} como convidado.": "{name} entró en la CE de {clan} como invitado.",
  "Convidado removido da CE de {clan}.": "Invitado eliminado de la CE de {clan}.",
  "Esse personagem já joga neste servidor.": "Ese personaje ya juega en este servidor.",
  "Não foi possível adicionar o personagem ao time.": "No se pudo añadir el personaje al equipo.",
  "{name} entrou no time de {server}.": "{name} entró en el equipo de {server}.",
  "{name} saiu do time de {server}.": "{name} salió del equipo de {server}.",
  "Token do bot gerado. Copie e coloque em SALARY_BRIDGE_TOKEN no .env do bot.": "Token del bot generado. Cópialo en SALARY_BRIDGE_TOKEN en el .env del bot.",
  "Token do bot revogado.": "Token del bot revocado.",
};

const ko: Record<string, string> = {
  "Ação inválida.": "잘못된 작업입니다.",
  "Apenas quem administra o servidor pode mexer nos salários.":
    "서버 관리자만 급여를 수정할 수 있습니다.",
  "Clã aliado inválido ou sem permissão para editar o servidor.":
    "동맹 클랜이 잘못되었거나 서버 편집 권한이 없습니다.",
  "Clã ou servidor inválido.": "클랜 또는 서버가 잘못되었습니다.",
  "Coeficiente inválido.": "계수가 잘못되었습니다.",
  "Coeficientes e poderes mínimos atualizados.": "계수와 최소 전투력이 업데이트되었습니다.",
  "Coeficientes recalculados pelo poder: {changed} de {total} jogador(es) ajustado(s).":
    "전투력 기준으로 계수를 재계산했습니다: {total}명 중 {changed}명 조정됨.",
  "Todos os coeficientes já estavam de acordo com o poder: {total} jogador(es) conferido(s).":
    "모든 계수가 이미 전투력과 일치했습니다: {total}명 확인됨.",
  "Cor inválida.": "색상이 잘못되었습니다.",
  "Dados do jogador atualizados.": "플레이어 정보가 업데이트되었습니다.",
  "Data de fim inválida.": "종료 시간이 잘못되었습니다.",
  "Divisão da pedra inválida.": "돌 분배 설정이 잘못되었습니다.",
  "Doação atualizada.": "기부가 업데이트되었습니다.",
  "Encontro inválido ou sem permissão para removê-lo.":
    "일정이 잘못되었거나 삭제 권한이 없습니다.",
  "Encontro removido junto com as presenças dele.": "일정과 참석 기록이 삭제되었습니다.",
  "Escolha clãs diferentes para mesclar.": "병합하려면 서로 다른 클랜을 선택하세요.",
  "Essa guerra já está encerrada.": "이미 종료된 전쟁입니다.",
  "Esse usuário já existe.": "이미 존재하는 아이디입니다.",
  "Este personagem ainda não está ligado a um jogador.":
    "이 캐릭터는 아직 플레이어와 연결되지 않았습니다.",
  "Guerra encerrada.": "전쟁이 종료되었습니다.",
  "Guerra iniciada. O tempo está sendo contado.": "전쟁이 시작되어 시간이 집계됩니다.",
  "Guerra não encontrada.": "전쟁을 찾을 수 없습니다.",
  "Guerra registrada e encerrada.": "전쟁이 등록되고 종료되었습니다.",
  "Há um prêmio inválido na seleção.": "선택 항목에 잘못된 보상이 있습니다.",
  "Informe o início da guerra.": "전쟁 시작 시간을 입력하세요.",
  "Informe o início e o fim da semana.": "주 시작일과 종료일을 입력하세요.",
  "Informe o nome de exibição.": "표시 이름을 입력하세요.",
  "Informe o nome do lançamento.": "항목 이름을 입력하세요.",
  "Informe o nome do personagem.": "캐릭터 이름을 입력하세요.",
  "Informe um nome de time com pelo menos 2 caracteres.": "팀 이름을 2자 이상 입력하세요.",
  "Informe um poder válido.": "올바른 전투력을 입력하세요.",
  "Informe um valor válido.": "올바른 금액을 입력하세요.",
  "Já existe outro personagem com esse nome no servidor.":
    "같은 이름의 다른 캐릭터가 이미 서버에 있습니다.",
  "Já existe um personagem com esse nome neste servidor.":
    "같은 이름의 캐릭터가 이미 이 서버에 있습니다.",
  "Já existe um time com esse nome neste servidor.": "같은 이름의 팀이 이미 이 서버에 있습니다.",
  "Já existe uma semana começando nesse dia.": "그 날짜에 시작하는 주차가 이미 있습니다.",
  "Jogador não encontrado neste servidor.": "이 서버에서 플레이어를 찾을 수 없습니다.",
  "Jogador não está no elenco desta semana.": "플레이어가 이번 주 명단에 없습니다.",
  "Jogador removido do elenco.": "플레이어를 명단에서 제거했습니다.",
  "Lançamento não encontrado.": "항목을 찾을 수 없습니다.",
  "Membro inválido para este clã.": "이 클랜에 속하지 않은 멤버입니다.",
  "Não foi possível criar a semana.": "주차를 만들 수 없습니다.",
  "Não foi possível criar o time.": "팀을 만들 수 없습니다.",
  "Não foi possível criar o usuário.": "사용자를 만들 수 없습니다.",
  "Não foi possível cadastrar o personagem.": "캐릭터를 등록할 수 없습니다.",
  "Não foi possível salvar o time do personagem.": "캐릭터 팀을 저장할 수 없습니다.",
  "Não foi possível salvar.": "저장할 수 없습니다.",
  "Nenhum jogador novo para adicionar.": "추가할 새 플레이어가 없습니다.",
  "Nenhum servidor com dono definido.": "소유자가 지정된 서버가 없습니다.",
  "Nenhum servidor está com a sincronização ativada.": "동기화가 켜진 서버가 없습니다.",
  "O fim precisa ser depois do início.": "종료는 시작 이후여야 합니다.",
  "O início da guerra está no futuro. Ajuste o registro.":
    "전쟁 시작이 미래입니다. 기록을 수정하세요.",
  "O nome não pode ficar vazio.": "이름은 비워둘 수 없습니다.",
  "O time escolhido não pertence a este servidor.": "선택한 팀이 이 서버 소속이 아닙니다.",
  "Pagamento do jogador atualizado.": "플레이어 급여가 업데이트되었습니다.",
  "Papel inválido.": "역할이 잘못되었습니다.",
  "Percentual inválido.": "비율이 잘못되었습니다.",
  "Perfil atualizado.": "프로필이 업데이트되었습니다.",
  "Personagem cadastrado manualmente.": "캐릭터를 수동으로 등록했습니다.",
  "Personagem não encontrado.": "캐릭터를 찾을 수 없습니다.",
  "Postura inválida.": "관계가 잘못되었습니다.",
  "Precisa existir pelo menos um administrador ativo.": "활성 관리자가 최소 한 명 있어야 합니다.",
  "Preferência inválida.": "보상 설정이 잘못되었습니다.",
  "Percentuais inválidos: escolha 0/25/50/75/100 e a soma não pode passar de 100%.":
    "비율이 잘못되었습니다: 0/25/50/75/100 중 선택하고 합계가 100%를 넘을 수 없습니다.",
  "Produção vai nos três espaços de vale; aqui entram só custos.":
    "생산은 계곡 세 칸에 입력하고, 여기에는 비용만 넣습니다.",
  "Registro de guerra removido.": "전쟁 기록을 삭제했습니다.",
  "Seleção de presenças inválida.": "참석 선택이 잘못되었습니다.",
  "Seleção inválida.": "선택이 잘못되었습니다.",
  "Selecione ao menos um jogador.": "플레이어를 하나 이상 선택하세요.",
  "Selecione dois clãs válidos.": "유효한 클랜 두 개를 선택하세요.",
  "Sem permissão de edição neste servidor.": "이 서버에서 편집 권한이 없습니다.",
  "Sem permissão para alterar este registro.": "이 기록을 변경할 권한이 없습니다.",
  "Sem permissão para criar times neste servidor.": "이 서버에서 팀을 만들 권한이 없습니다.",
  "Sem permissão para definir a postura dos clãs neste servidor.":
    "이 서버에서 클랜 관계를 지정할 권한이 없습니다.",
  "Sem permissão para definir este servidor casa.": "이 소속 서버를 지정할 권한이 없습니다.",
  "Sem permissão para editar times neste servidor.": "이 서버에서 팀을 편집할 권한이 없습니다.",
  "Sem permissão para remover times neste servidor.": "이 서버에서 팀을 삭제할 권한이 없습니다.",
  "Sem permissão para vincular clãs a times neste servidor.":
    "이 서버에서 클랜을 팀에 연결할 권한이 없습니다.",
  "Sem permissão para vincular jogadores aos clãs neste servidor.":
    "이 서버에서 플레이어를 클랜에 연결할 권한이 없습니다.",
  "Semana não encontrada.": "주차를 찾을 수 없습니다.",
  "Senha redefinida. Sessões antigas foram encerradas.":
    "비밀번호가 재설정되고 기존 세션이 종료되었습니다.",
  "Servidor da guerra inválido ou sem acesso.": "전쟁 서버가 잘못되었거나 접근 권한이 없습니다.",
  "Servidor inválido ou sem permissão de edição.": "서버가 잘못되었거나 편집 권한이 없습니다.",
  "Servidor inválido ou sem permissão para administrá-lo.":
    "서버가 잘못되었거나 관리 권한이 없습니다.",
  "Servidor inválido ou sem permissão para distribuir o prêmio.":
    "서버가 잘못되었거나 보상 배분 권한이 없습니다.",
  "Servidor inválido ou sem permissão para marcar presenças.":
    "서버가 잘못되었거나 참석 표시 권한이 없습니다.",
  "Servidor inválido ou sem permissão para registrar encontros.":
    "서버가 잘못되었거나 일정 등록 권한이 없습니다.",
  "Servidor inválido.": "서버가 잘못되었습니다.",
  "Servidor não encontrado.": "서버를 찾을 수 없습니다.",
  "Time inválido.": "팀이 잘못되었습니다.",
  "Tipo de guerra inválido.": "전쟁 유형이 잘못되었습니다.",
  "Usuário desativado.": "사용자를 비활성화했습니다.",
  "Usuário deve ter de 3 a 32 caracteres: letras, números, ponto, hífen ou _.":
    "아이디는 3~32자이며 문자, 숫자, 점, 하이픈, 밑줄만 사용할 수 있습니다.",
  "Usuário não encontrado.": "사용자를 찾을 수 없습니다.",
  "Usuário reativado.": "사용자를 다시 활성화했습니다.",
  "Vale inválido.": "계곡이 잘못되었습니다.",
  "Você não pode alterar o seu próprio papel.": "자신의 역할은 변경할 수 없습니다.",
  "Você não pode desativar o seu próprio usuário.": "자신의 계정은 비활성화할 수 없습니다.",
  "Acessos removidos. O usuário não verá nenhum servidor.":
    "접근 권한이 제거되어 사용자는 어떤 서버도 볼 수 없습니다.",
  "A seleção inclui um encontro que não é desta semana do servidor.":
    "선택 항목에 이 서버의 이번 주가 아닌 일정이 포함되어 있습니다.",
  "A seleção inclui um jogador que não é dos clãs aliados deste servidor.":
    "선택 항목에 이 서버의 동맹 클랜이 아닌 플레이어가 포함되어 있습니다.",
  "A seleção inclui um membro que não é dos clãs aliados deste servidor.":
    "선택 항목에 이 서버의 동맹 클랜이 아닌 멤버가 포함되어 있습니다.",
  "Cada membro só pode receber um baú de cada raridade.":
    "각 멤버는 등급별로 상자를 하나만 받을 수 있습니다.",
  "Informe um horário válido (HH:MM) para o encontro.": "일정 시간을 올바르게(HH:MM) 입력하세요.",
  "Informe uma data válida para o encontro.": "일정 날짜를 올바르게 입력하세요.",
  "A senha precisa ter pelo menos 8 caracteres.": "비밀번호는 8자 이상이어야 합니다.",
  "A senha é longa demais.": "비밀번호가 너무 깁니다.",
  "Plano de {clan} salvo.": "{clan} 계획이 저장되었습니다.",
  "{clan}: postura removida.": "{clan}: 관계가 제거되었습니다.",
  "{clan}: {stance}.": "{clan}: {stance}.",
  "{player} não está em {clan}.": "{player} 님은 {clan}에 없습니다.",
  "{player} saiu de {clan}.": "{player} 님이 {clan}에서 나갔습니다.",
  "{player} já está em {clan}.": "{player} 님은 이미 {clan}에 있습니다.",
  "{player} vinculado a {clan}.": "{player} 님을 {clan}에 연결했습니다.",
  "{clan} agora está em {team}.": "{clan}이(가) 이제 {team}에 있습니다.",
  "{clan} sem time.": "{clan} 팀 없음.",
  "Usuário {username} criado. Defina os servidores liberados abaixo.":
    "사용자 {username} 생성됨. 아래에서 권한 서버를 지정하세요.",
  "Custo lançado: {name}.": "비용 등록: {name}.",
  "Custo lançado: {name}. Registrado também na gestão do castelo.":
    "비용 등록: {name}. 캐슬 관리에도 기록되었습니다.",
  "{vale} limpo.": "{vale} 초기화됨.",
  "{vale} salvo.": "{vale} 저장됨.",
  "Lançamento removido: {name}.": "항목 삭제: {name}.",
  "Time {name} criado.": "{name} 팀이 생성되었습니다.",
  "Time {name} atualizado.": "{name} 팀이 업데이트되었습니다.",
  "Time {team} removido.": "{team} 팀이 삭제되었습니다.",
  "Servidor casa definido: {server}.": "소속 서버가 지정되었습니다: {server}.",
  "Encontro de {date} às {time} registrado.": "{date} {time} 일정이 등록되었습니다.",
  "{source} agora é tratado como {target}: {count} personagem(ns) reapontado(s).":
    "{source}을(를) {target}(으)로 병합했습니다. 재지정된 캐릭터: {count}.",
  "Servidores liberados: {count}.": "권한 서버: {count}개.",
  "Servidores com dono definido: {count}.": "소유자가 지정된 서버: {count}개.",
  "Jogadores adicionados ao elenco: {count}.": "명단에 추가된 플레이어: {count}명.",
  "Aliados adicionados ao elenco: {count}.": "명단에 추가된 동맹: {count}명.",
  "Semana criada com {count} jogadores dos clãs aliados no elenco.":
    "주차가 생성되었습니다. 동맹 클랜 플레이어 {count}명이 명단에 포함됐습니다.",
  "Semana criada. Nenhum jogador aliado encontrado para o elenco.":
    "주차가 생성되었습니다. 명단에 넣을 동맹 플레이어가 없습니다.",
  "Semana removida com produção, custos e elenco.": "주차가 생산·비용·명단과 함께 삭제되었습니다.",
  "{label}: sincronização ativada.": "{label}: 동기화가 켜졌습니다.",
  "{label}: sincronização desativada.": "{label}: 동기화가 꺼졌습니다.",
  "Servidores com falha: {failed}. {detail}": "실패한 서버: {failed}. {detail}",
  "Informe o valor do {vale}.": "{vale} 금액을 입력하세요.",
  "Coeficiente da faixa {tier} inválido.": "{tier} 구간의 계수가 잘못되었습니다.",
  "Poder mínimo da faixa {tier} inválido.": "{tier} 구간의 최소 전투력이 잘못되었습니다.",
  "Baú de {month} salvo: {chests} baú(s) para {members} membro(s). Custo de {gold} gold lançado na gestão do castelo.":
    "{month} 상자 저장됨: 상자 {chests}개 · 대상 {members}명. {gold} 골드 비용이 캐슬 관리에 기록되었습니다.",
  "Servidor inválido ou sem permissão para gerenciar os recursos.":
    "서버가 잘못되었거나 자원 관리 권한이 없습니다.",
  "Lançamento inválido.": "내역이 잘못되었습니다.",
  "Informe apenas valores positivos em darksteel e gold.":
    "다크스틸과 골드는 0 이상의 값만 입력하세요.",
  "Informe darksteel ou gold no lançamento.": "내역에 다크스틸 또는 골드를 입력하세요.",
  "Valor acima do limite permitido.": "허용된 한도를 초과한 값입니다.",
  "Lançamento não encontrado neste mês.": "이번 달에서 내역을 찾을 수 없습니다.",
  "Lançamento adicionado em {month}: {darksteel} darksteel e {gold} gold.":
    "{month} 내역 추가됨: 다크스틸 {darksteel} · 골드 {gold}.",
  "Lançamento atualizado em {month}.": "{month} 내역이 업데이트되었습니다.",
  "Lançamento removido de {month}.": "{month} 내역이 삭제되었습니다.",
  "falha ao sincronizar.": "동기화 실패.",
  "ranking vazio.": "랭킹이 비어 있음.",
  "{label}: {read} jogadores lidos, {created} novos, {updated} atualizados.":
    "{label}: {read}명 조회, 신규 {created}명, 업데이트 {updated}명.",
  "Servidores sincronizados: {count} · novos: {created} · atualizados: {updated}.":
    "동기화된 서버: {count} · 신규: {created} · 업데이트: {updated}.",
  "Selecione um jogador do ranking geral do jogo.": "게임 전체 랭킹에서 플레이어를 선택하세요.",
  "Jogador não encontrado no ranking geral do jogo.":
    "게임 전체 랭킹에서 플레이어를 찾을 수 없습니다.",
  "Esse jogador é deste servidor: marque a presença dele na tabela acima.":
    "이 서버 소속 플레이어입니다. 위 표에서 참석을 표시하세요.",
  "Esse jogador já está no bloco custom.": "이미 커스텀 블록에 있는 플레이어입니다.",
  "Não foi possível adicionar o membro.": "멤버를 추가하지 못했습니다.",
  "Servidor inválido ou sem permissão para montar o bloco custom.":
    "서버가 잘못되었거나 커스텀 블록을 만들 권한이 없습니다.",
  "Sem permissão para mexer no bloco custom deste servidor.":
    "이 서버의 커스텀 블록을 변경할 권한이 없습니다.",
  "Membro inválido ou sem permissão para removê-lo.": "멤버가 잘못되었거나 제거할 권한이 없습니다.",
  "Membro removido do bloco custom junto com as presenças dele.":
    "멤버와 해당 참석 기록이 커스텀 블록에서 제거되었습니다.",
  "{name} entrou no bloco custom.": "{name}님이 커스텀 블록에 추가되었습니다.",
  "Presenças do bloco custom salvas: {marks} em {fights} encontro(s).":
    "커스텀 블록 참석 저장됨: {marks}건 · {fights}개 일정.",
  "A seleção inclui um membro que não está no bloco custom deste servidor.":
    "선택에 이 서버의 커스텀 블록에 없는 멤버가 포함되어 있습니다.",
  "Pagamento do jogador marcado como pago.": "플레이어 급여를 지급으로 표시했습니다.",
  "Pagamento do jogador marcado como pendente.": "플레이어 급여를 미지급으로 표시했습니다.",
  "Membro inválido.": "멤버가 잘못되었습니다.",
  "Membro não tem baú neste mês.": "이번 달에 상자가 없는 멤버입니다.",
  "Baús de {name} marcados como entregues.": "{name}님의 상자를 전달로 표시했습니다.",
  "Entrega dos baús de {name} desmarcada.": "{name}님의 상자 전달 표시를 취소했습니다.",
  "Escolha um membro de outro clã aliado.": "다른 동맹 클랜 멤버를 선택하세요.",
  "Esse membro não é convidado deste plano.": "이 멤버는 이 계획의 게스트가 아닙니다.",
  "{name} entrou na CE de {clan} como convidado.": "{name}님이 {clan} CE에 게스트로 참여했습니다.",
  "Convidado removido da CE de {clan}.": "{clan} CE에서 게스트를 제거했습니다.",
  "Esse personagem já joga neste servidor.": "이 캐릭터는 이미 이 서버에서 플레이합니다.",
  "Não foi possível adicionar o personagem ao time.": "캐릭터를 팀에 추가하지 못했습니다.",
  "{name} entrou no time de {server}.": "{name}이(가) {server} 팀에 들어갔습니다.",
  "{name} saiu do time de {server}.": "{name}이(가) {server} 팀에서 나갔습니다.",
  "Token do bot gerado. Copie e coloque em SALARY_BRIDGE_TOKEN no .env do bot.": "봇 토큰이 생성되었습니다. 봇 .env의 SALARY_BRIDGE_TOKEN에 붙여넣으세요.",
  "Token do bot revogado.": "봇 토큰이 취소되었습니다.",
};

const uk: Record<string, string> = {
  "Ação inválida.": "Недійсна дія.",
  "Apenas quem administra o servidor pode mexer nos salários.":
    "Лише той, хто керує сервером, може змінювати зарплати.",
  "Clã aliado inválido ou sem permissão para editar o servidor.":
    "Недійсний клан-союзник або немає дозволу редагувати сервер.",
  "Clã ou servidor inválido.": "Недійсний клан або сервер.",
  "Coeficiente inválido.": "Недійсний коефіцієнт.",
  "Coeficientes e poderes mínimos atualizados.": "Коефіцієнти й мінімальну силу оновлено.",
  "Coeficientes recalculados pelo poder: {changed} de {total} jogador(es) ajustado(s).":
    "Коефіцієнти перераховано за силою: скориговано {changed} з {total} гравців.",
  "Todos os coeficientes já estavam de acordo com o poder: {total} jogador(es) conferido(s).":
    "Усі коефіцієнти вже відповідали силі: перевірено {total} гравців.",
  "Cor inválida.": "Недійсний колір.",
  "Dados do jogador atualizados.": "Дані гравця оновлено.",
  "Data de fim inválida.": "Недійсна дата завершення.",
  "Divisão da pedra inválida.": "Недійсний поділ каменю.",
  "Doação atualizada.": "Пожертву оновлено.",
  "Encontro inválido ou sem permissão para removê-lo.": "Недійсна зустріч або немає дозволу її видалити.",
  "Encontro removido junto com as presenças dele.": "Зустріч видалено разом з її відвідуваннями.",
  "Escolha clãs diferentes para mesclar.": "Виберіть різні клани для об'єднання.",
  "Essa guerra já está encerrada.": "Ця війна вже завершена.",
  "Esse usuário já existe.": "Цей користувач уже існує.",
  "Este personagem ainda não está ligado a um jogador.":
    "Цей персонаж ще не прив'язаний до гравця.",
  "Guerra encerrada.": "Війну завершено.",
  "Guerra iniciada. O tempo está sendo contado.": "Війну розпочато. Час відраховується.",
  "Guerra não encontrada.": "Війну не знайдено.",
  "Guerra registrada e encerrada.": "Війну зареєстровано й завершено.",
  "Há um prêmio inválido na seleção.": "У виборі є недійсна нагорода.",
  "Informe o início da guerra.": "Вкажіть початок війни.",
  "Informe o início e o fim da semana.": "Вкажіть початок і кінець тижня.",
  "Informe o nome de exibição.": "Вкажіть відображуване ім'я.",
  "Informe o nome do lançamento.": "Вкажіть назву операції.",
  "Informe o nome do personagem.": "Вкажіть ім'я персонажа.",
  "Informe um nome de time com pelo menos 2 caracteres.":
    "Вкажіть назву команди щонайменше з 2 символів.",
  "Informe um poder válido.": "Вкажіть дійсну силу.",
  "Informe um valor válido.": "Вкажіть дійсну суму.",
  "Já existe outro personagem com esse nome no servidor.":
    "На сервері вже є інший персонаж з таким ім'ям.",
  "Já existe um personagem com esse nome neste servidor.":
    "На цьому сервері вже є персонаж з таким ім'ям.",
  "Já existe um time com esse nome neste servidor.": "На цьому сервері вже є команда з такою назвою.",
  "Já existe uma semana começando nesse dia.": "Уже є тиждень, що починається цього дня.",
  "Jogador não encontrado neste servidor.": "Гравця не знайдено на цьому сервері.",
  "Jogador não está no elenco desta semana.": "Гравець не в складі цього тижня.",
  "Jogador removido do elenco.": "Гравця видалено зі складу.",
  "Lançamento não encontrado.": "Операцію не знайдено.",
  "Membro inválido para este clã.": "Недійсний учасник для цього клану.",
  "Não foi possível criar a semana.": "Не вдалося створити тиждень.",
  "Não foi possível criar o time.": "Не вдалося створити команду.",
  "Não foi possível criar o usuário.": "Не вдалося створити користувача.",
  "Não foi possível cadastrar o personagem.": "Не вдалося зареєструвати персонажа.",
  "Não foi possível salvar o time do personagem.": "Не вдалося зберегти команду персонажа.",
  "Não foi possível salvar.": "Не вдалося зберегти.",
  "Nenhum jogador novo para adicionar.": "Немає нових гравців для додавання.",
  "Nenhum servidor com dono definido.": "Немає сервера з указаним власником.",
  "Nenhum servidor está com a sincronização ativada.": "Жоден сервер не має ввімкненої синхронізації.",
  "O fim precisa ser depois do início.": "Кінець має бути після початку.",
  "O início da guerra está no futuro. Ajuste o registro.":
    "Початок війни в майбутньому. Виправте запис.",
  "O nome não pode ficar vazio.": "Ім'я не може бути порожнім.",
  "O time escolhido não pertence a este servidor.": "Вибрана команда не належить цьому серверу.",
  "Pagamento do jogador atualizado.": "Виплату гравця оновлено.",
  "Papel inválido.": "Недійсна роль.",
  "Percentual inválido.": "Недійсний відсоток.",
  "Perfil atualizado.": "Профіль оновлено.",
  "Personagem cadastrado manualmente.": "Персонажа зареєстровано вручну.",
  "Personagem não encontrado.": "Персонажа не знайдено.",
  "Postura inválida.": "Недійсне ставлення.",
  "Precisa existir pelo menos um administrador ativo.": "Має існувати щонайменше один активний адміністратор.",
  "Preferência inválida.": "Недійсна настройка.",
  "Percentuais inválidos: escolha 0/25/50/75/100 e a soma não pode passar de 100%.":
    "Недійсні відсотки: виберіть 0/25/50/75/100, сума не може перевищувати 100%.",
  "Produção vai nos três espaços de vale; aqui entram só custos.":
    "Виробництво йде в три комірки долини; тут лише витрати.",
  "Registro de guerra removido.": "Запис війни видалено.",
  "Seleção de presenças inválida.": "Недійсний вибір відвідувань.",
  "Seleção inválida.": "Недійсний вибір.",
  "Selecione ao menos um jogador.": "Виберіть щонайменше одного гравця.",
  "Selecione dois clãs válidos.": "Виберіть два дійсні клани.",
  "Sem permissão de edição neste servidor.": "Немає дозволу на редагування цього сервера.",
  "Sem permissão para alterar este registro.": "Немає дозволу змінювати цей запис.",
  "Sem permissão para criar times neste servidor.": "Немає дозволу створювати команди на цьому сервері.",
  "Sem permissão para definir a postura dos clãs neste servidor.":
    "Немає дозволу встановлювати ставлення кланів на цьому сервері.",
  "Sem permissão para definir este servidor casa.": "Немає дозволу встановлювати цей домашній сервер.",
  "Sem permissão para editar times neste servidor.": "Немає дозволу редагувати команди на цьому сервері.",
  "Sem permissão para remover times neste servidor.": "Немає дозволу видаляти команди на цьому сервері.",
  "Sem permissão para vincular clãs a times neste servidor.":
    "Немає дозволу прив'язувати клани до команд на цьому сервері.",
  "Sem permissão para vincular jogadores aos clãs neste servidor.":
    "Немає дозволу прив'язувати гравців до кланів на цьому сервері.",
  "Semana não encontrada.": "Тиждень не знайдено.",
  "Senha redefinida. Sessões antigas foram encerradas.": "Пароль скинуто. Старі сесії завершено.",
  "Servidor da guerra inválido ou sem acesso.": "Сервер війни недійсний або недоступний.",
  "Servidor inválido ou sem permissão de edição.": "Сервер недійсний або немає дозволу на редагування.",
  "Servidor inválido ou sem permissão para administrá-lo.":
    "Сервер недійсний або немає дозволу ним керувати.",
  "Servidor inválido ou sem permissão para distribuir o prêmio.":
    "Сервер недійсний або немає дозволу розподіляти нагороду.",
  "Servidor inválido ou sem permissão para marcar presenças.":
    "Сервер недійсний або немає дозволу позначати відвідування.",
  "Servidor inválido ou sem permissão para registrar encontros.":
    "Сервер недійсний або немає дозволу реєструвати зустрічі.",
  "Servidor inválido.": "Недійсний сервер.",
  "Servidor não encontrado.": "Сервер не знайдено.",
  "Time inválido.": "Недійсна команда.",
  "Tipo de guerra inválido.": "Недійсний тип війни.",
  "Usuário desativado.": "Користувача вимкнено.",
  "Usuário deve ter de 3 a 32 caracteres: letras, números, ponto, hífen ou _.":
    "Користувач має містити від 3 до 32 символів: літери, цифри, крапку, дефіс або _.",
  "Usuário não encontrado.": "Користувача не знайдено.",
  "Usuário reativado.": "Користувача знову активовано.",
  "Vale inválido.": "Недійсна долина.",
  "Você não pode alterar o seu próprio papel.": "Ви не можете змінити власну роль.",
  "Você não pode desativar o seu próprio usuário.": "Ви не можете вимкнути власного користувача.",
  "Acessos removidos. O usuário não verá nenhum servidor.":
    "Доступи видалено. Користувач не бачитиме жодного сервера.",
  "A seleção inclui um encontro que não é desta semana do servidor.":
    "Вибір містить зустріч, що не належить до цього тижня сервера.",
  "A seleção inclui um jogador que não é dos clãs aliados deste servidor.":
    "Вибір містить гравця, що не належить до кланів-союзників цього сервера.",
  "A seleção inclui um membro que não é dos clãs aliados deste servidor.":
    "Вибір містить учасника, що не належить до кланів-союзників цього сервера.",
  "Cada membro só pode receber um baú de cada raridade.":
    "Кожен учасник може отримати лише одну скриню кожної рідкості.",
  "Informe um horário válido (HH:MM) para o encontro.": "Вкажіть дійсний час (HH:MM) для зустрічі.",
  "Informe uma data válida para o encontro.": "Вкажіть дійсну дату для зустрічі.",
  "A senha precisa ter pelo menos 8 caracteres.": "Пароль має містити щонайменше 8 символів.",
  "A senha é longa demais.": "Пароль задовгий.",
  "Plano de {clan} salvo.": "План {clan} збережено.",
  "{clan}: postura removida.": "{clan}: ставлення видалено.",
  "{clan}: {stance}.": "{clan}: {stance}.",
  "{player} não está em {clan}.": "{player} не в {clan}.",
  "{player} saiu de {clan}.": "{player} вийшов з {clan}.",
  "{player} já está em {clan}.": "{player} уже в {clan}.",
  "{player} vinculado a {clan}.": "{player} прив'язано до {clan}.",
  "{clan} agora está em {team}.": "{clan} тепер у {team}.",
  "{clan} sem time.": "{clan} без команди.",
  "Usuário {username} criado. Defina os servidores liberados abaixo.":
    "Користувача {username} створено. Вкажіть відкриті сервери нижче.",
  "Custo lançado: {name}.": "Витрату додано: {name}.",
  "Custo lançado: {name}. Registrado também na gestão do castelo.":
    "Витрату додано: {name}. Також записано в управлінні замком.",
  "{vale} limpo.": "{vale} очищено.",
  "{vale} salvo.": "{vale} збережено.",
  "Lançamento removido: {name}.": "Операцію видалено: {name}.",
  "Time {name} criado.": "Команду {name} створено.",
  "Time {name} atualizado.": "Команду {name} оновлено.",
  "Time {team} removido.": "Команду {team} видалено.",
  "Servidor casa definido: {server}.": "Домашній сервер встановлено: {server}.",
  "Encontro de {date} às {time} registrado.": "Зустріч {date} о {time} зареєстровано.",
  "{source} agora é tratado como {target}: {count} personagem(ns) reapontado(s).":
    "{source} тепер вважається {target}: перенаправлено персонажів: {count}.",
  "Servidores liberados: {count}.": "Відкритих серверів: {count}.",
  "Servidores com dono definido: {count}.": "Серверів із власником: {count}.",
  "Jogadores adicionados ao elenco: {count}.": "Гравців додано до складу: {count}.",
  "Aliados adicionados ao elenco: {count}.": "Союзників додано до складу: {count}.",
  "Semana criada com {count} jogadores dos clãs aliados no elenco.":
    "Тиждень створено з {count} гравцями кланів-союзників у складі.",
  "Semana criada. Nenhum jogador aliado encontrado para o elenco.":
    "Тиждень створено. Гравців-союзників для складу не знайдено.",
  "Semana removida com produção, custos e elenco.": "Тиждень видалено разом із виробництвом, витратами та складом.",
  "{label}: sincronização ativada.": "{label}: синхронізацію ввімкнено.",
  "{label}: sincronização desativada.": "{label}: синхронізацію вимкнено.",
  "Servidores com falha: {failed}. {detail}": "Сервери з помилкою: {failed}. {detail}",
  "Informe o valor do {vale}.": "Вкажіть суму {vale}.",
  "Coeficiente da faixa {tier} inválido.": "Недійсний коефіцієнт діапазону {tier}.",
  "Poder mínimo da faixa {tier} inválido.": "Недійсна мінімальна сила діапазону {tier}.",
  "Baú de {month} salvo: {chests} baú(s) para {members} membro(s). Custo de {gold} gold lançado na gestão do castelo.":
    "Скрині {month} збережено: {chests} скринь для {members} учасників. Витрату {gold} золота записано в управлінні замком.",
  "Servidor inválido ou sem permissão para gerenciar os recursos.":
    "Сервер недійсний або немає дозволу керувати ресурсами.",
  "Lançamento inválido.": "Недійсна операція.",
  "Informe apenas valores positivos em darksteel e gold.":
    "Вкажіть лише додатні значення в darksteel і gold.",
  "Informe darksteel ou gold no lançamento.": "Вкажіть darksteel або gold в операції.",
  "Valor acima do limite permitido.": "Сума перевищує дозволений ліміт.",
  "Lançamento não encontrado neste mês.": "Операцію не знайдено цього місяця.",
  "Lançamento adicionado em {month}: {darksteel} darksteel e {gold} gold.":
    "Операцію додано в {month}: {darksteel} darksteel і {gold} gold.",
  "Lançamento atualizado em {month}.": "Операцію оновлено в {month}.",
  "Lançamento removido de {month}.": "Операцію видалено з {month}.",
  "falha ao sincronizar.": "помилка синхронізації.",
  "ranking vazio.": "порожній рейтинг.",
  "{label}: {read} jogadores lidos, {created} novos, {updated} atualizados.":
    "{label}: прочитано {read} гравців, нових {created}, оновлених {updated}.",
  "Servidores sincronizados: {count} · novos: {created} · atualizados: {updated}.":
    "Серверів синхронізовано: {count} · нових: {created} · оновлених: {updated}.",
  "Selecione um jogador do ranking geral do jogo.": "Виберіть гравця із загального рейтингу гри.",
  "Jogador não encontrado no ranking geral do jogo.": "Гравця не знайдено в загальному рейтингу гри.",
  "Esse jogador é deste servidor: marque a presença dele na tabela acima.":
    "Цей гравець із цього сервера: позначте його відвідування в таблиці вище.",
  "Esse jogador já está no bloco custom.": "Цей гравець уже у власному блоці.",
  "Não foi possível adicionar o membro.": "Не вдалося додати учасника.",
  "Servidor inválido ou sem permissão para montar o bloco custom.":
    "Сервер недійсний або немає дозволу формувати власний блок.",
  "Sem permissão para mexer no bloco custom deste servidor.":
    "Немає дозволу змінювати власний блок цього сервера.",
  "Membro inválido ou sem permissão para removê-lo.": "Недійсний учасник або немає дозволу його видалити.",
  "Membro removido do bloco custom junto com as presenças dele.":
    "Учасника видалено з власного блоку разом з його відвідуваннями.",
  "{name} entrou no bloco custom.": "{name} увійшов до власного блоку.",
  "Presenças do bloco custom salvas: {marks} em {fights} encontro(s).":
    "Відвідування власного блоку збережено: {marks} у {fights} зустрічах.",
  "A seleção inclui um membro que não está no bloco custom deste servidor.":
    "Вибір містить учасника, якого немає у власному блоці цього сервера.",
  "Pagamento do jogador marcado como pago.": "Виплату гравця позначено як виплачену.",
  "Pagamento do jogador marcado como pendente.": "Виплату гравця позначено як таку, що очікує.",
  "Membro inválido.": "Недійсний учасник.",
  "Membro não tem baú neste mês.": "Учасник не має скрині цього місяця.",
  "Baús de {name} marcados como entregues.": "Скрині {name} позначено як видані.",
  "Entrega dos baús de {name} desmarcada.": "Позначку видачі скринь {name} знято.",
  "Escolha um membro de outro clã aliado.": "Виберіть учасника з іншого клану-союзника.",
  "Esse membro não é convidado deste plano.": "Цей учасник не є гостем цього плану.",
  "{name} entrou na CE de {clan} como convidado.": "{name} увійшов до CE {clan} як гість.",
  "Convidado removido da CE de {clan}.": "Гостя видалено з CE {clan}.",
  "Esse personagem já joga neste servidor.": "Цей персонаж уже грає на цьому сервері.",
  "Não foi possível adicionar o personagem ao time.": "Не вдалося додати персонажа до команди.",
  "{name} entrou no time de {server}.": "{name} приєднався до команди {server}.",
  "{name} saiu do time de {server}.": "{name} вийшов з команди {server}.",
  "Token do bot gerado. Copie e coloque em SALARY_BRIDGE_TOKEN no .env do bot.": "Токен бота створено. Скопіюйте його в SALARY_BRIDGE_TOKEN у .env бота.",
  "Token do bot revogado.": "Токен бота відкликано.",
};

const tables: Record<Locale, Record<string, string>> = { pt: {}, en, es, ko, uk };

export function translateMessage(locale: Locale, message: string, vars?: Vars): string {
  const template = locale === DEFAULT_LOCALE ? message : tables[locale]?.[message] ?? message;
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in vars ? String(vars[name]) : match,
  );
}

export type MessageTranslator = (message: string, vars?: Vars) => string;
