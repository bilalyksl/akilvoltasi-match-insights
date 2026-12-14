// Explicit mutation inventory: POST RPCs that only read state must not consume
// the write budget. Keep the database guard's path inventory in sync.
export const gatewayActions = {
 lobby: ['create_room_atomic','set_room_content_language','join_room_as_player','join_room_spectator','start_game','accept_rematch','leave_finished_match'],
 chat: ['send_global_message'],
 game: ['submit_player_answer','persist_player_answers_batch','persist_full_game_results_batch','advance_question','finish_speedrun_game','ben_bilirim_select_letter','ben_bilirim_submit_answer','ben_bilirim_take_letter','ben_bilirim_press_buzzer','ben_bilirim_handle_timeout','play_risk','advance_risk','throw_tomato','clear_tomato_debuff','use_sabotage'],
};
export function gatewayScope(path, method) {
 if (method === 'PATCH' && path === '/rooms' || method === 'DELETE' && path === '/room_players') return 'lobby';
 if (method !== 'POST') return null;
 for (const [scope,names] of Object.entries(gatewayActions)) if(names.some(name=>path==='/rpc/'+name))return scope;
 return null;
}
