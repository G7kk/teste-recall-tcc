const supabase = require('../config/supabaseClient');
const logger = require('../config/logger');

class AchievementService {
    // Função melhorada que cria a conquista automaticamente se não existir
    static async updateAchievementProgress(userId, achievementKey, increment = 1) {
        try {
            // Buscar o tipo de conquista
            const { data: achievementType, error: typeError } = await supabase
                .from('achievement_types')
                .select('id, target_value')
                .eq('key', achievementKey)
                .eq('is_active', true)
                .single();

            if (typeError || !achievementType) {
                logger.warn(`Achievement type not found: ${achievementKey}`);
                return;
            }

            // Buscar progresso existente do usuário
            const { data: existingProgress, error: progressError } = await supabase
                .from('user_achievements')
                .select('*')
                .eq('user_id', userId)
                .eq('achievement_type_id', achievementType.id)
                .single();

            if (progressError && progressError.code !== 'PGRST116') {
                logger.error(`Error fetching achievement progress: ${progressError.message}`);
                return;
            }

            if (existingProgress) {
                // ATUALIZAR progresso existente
                const newProgress = Math.min(
                    existingProgress.current_progress + increment,
                    achievementType.target_value
                );
                
                const wasCompleted = existingProgress.is_completed;
                const isNowCompleted = newProgress >= achievementType.target_value;

                const updateData = {
                    current_progress: newProgress,
                    updated_at: new Date().toISOString()
                };

                // Se acabou de completar agora
                if (!wasCompleted && isNowCompleted) {
                    updateData.is_completed = true;
                    updateData.completed_at = new Date().toISOString();
                    logger.info(`🏆 Achievement completed: ${achievementKey} for user ${userId}`);
                }

                const { error: updateError } = await supabase
                    .from('user_achievements')
                    .update(updateData)
                    .eq('id', existingProgress.id);

                if (updateError) {
                    logger.error(`Error updating achievement progress: ${updateError.message}`);
                }
            } else {
                // CRIAR novo progresso (primeira vez que essa conquista é tocada)
                const newProgress = Math.min(increment, achievementType.target_value);
                const isCompleted = newProgress >= achievementType.target_value;

                const insertData = {
                    user_id: userId,
                    achievement_type_id: achievementType.id,
                    current_progress: newProgress,
                    is_completed: isCompleted,
                    completed_at: isCompleted ? new Date().toISOString() : null
                };

                const { error: insertError } = await supabase
                    .from('user_achievements')
                    .insert(insertData);

                if (insertError) {
                    logger.error(`Error creating achievement progress: ${insertError.message}`);
                } else {
                    logger.info(`📊 Achievement progress created: ${achievementKey} for user ${userId} (${newProgress}/${achievementType.target_value})`);
                    
                    if (isCompleted) {
                        logger.info(`🏆 Achievement completed immediately: ${achievementKey} for user ${userId}`);
                    }
                }
            }

        } catch (error) {
            logger.error(`Error in updateAchievementProgress: ${error.message}`);
        }
    }

    // Função para criar conquistas iniciais (só para usuários novos)
    static async createInitialAchievements(userId) {
        try {
            // Verificar se o usuário já tem conquistas
            const { data: existingAchievements, error: checkError } = await supabase
                .from('user_achievements')
                .select('id')
                .eq('user_id', userId)
                .limit(1);

            if (checkError) {
                logger.error(`Error checking existing achievements: ${checkError.message}`);
                return;
            }

            // Se já tem conquistas, não fazer nada
            if (existingAchievements && existingAchievements.length > 0) {
                logger.info(`User ${userId} already has achievements, skipping initial creation`);
                return;
            }

            // Criar conquistas iniciais apenas se for usuário novo
            const { error } = await supabase.rpc('create_initial_achievements_for_user', {
                user_uuid: userId
            });
            
            if (error) {
                logger.error(`Error creating initial achievements: ${error.message}`);
            } else {
                logger.info(`Initial achievements created for new user ${userId}`);
            }
        } catch (error) {
            logger.error(`Error in createInitialAchievements: ${error.message}`);
        }
    }
}

module.exports = AchievementService;