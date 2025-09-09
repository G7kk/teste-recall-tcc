import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Bar } from 'react-chartjs-2';
import { Chart as ChartJS, CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend } from 'chart.js';
import Header from '../components/common/Header';
import { 
    fetchAnalyticsSummary, 
    fetchReviewsOverTime, 
    fetchPerformanceInsights,
    fetchUserAchievements // Nova importação
} from '../api/analytics';

import '../assets/css/progress.css';

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend);

const StatCard = ({ label, value, icon, loading, color }) => {
    if (loading) {
        return <div className="stat-card skeleton"></div>;
    }
    return (
        <div className="stat-card">
            <div className="stat-icon-wrapper" style={{ '--icon-color': `var(--color-${color}-100)`, '--icon-bg': `var(--color-${color}-500)` }}>
                <i className={`fas ${icon}`}></i>
            </div>
            <div className="stat-info">
                <span className="stat-value">{value}</span>
                <span className="stat-label">{label}</span>
            </div>
        </div>
    );
};

const StatsGrid = () => {
    const [summary, setSummary] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        fetchAnalyticsSummary()
            .then(setSummary)
            .catch(console.error)
            .finally(() => setLoading(false));
    }, []);

    const stats = [
        { label: "Total de Revisões", value: summary?.total_reviews ?? '--', icon: "fa-layer-group", color: "primary" },
        { label: "Precisão Média", value: `${Math.round(summary?.average_accuracy ?? 0)}%`, icon: "fa-bullseye", color: "success" },
        { label: "Melhor Sequência", value: `${summary?.max_streak ?? 0} dias`, icon: "fa-fire", color: "warning" },
        { label: "Cards Dominados", value: summary?.mastered_cards ?? 0, icon: "fa-award", color: "info" },
    ];

    return (
        <section className="stats-overview-grid">
            {stats.map(stat => <StatCard key={stat.label} {...stat} loading={loading} />)}
        </section>
    );
};

const ActivityChart = () => {
    const [chartData, setChartData] = useState(null);
    const [timeRange, setTimeRange] = useState(7);
    const [status, setStatus] = useState('loading');

    useEffect(() => {
        setStatus('loading');
        fetchReviewsOverTime(timeRange)
            .then(reviewsData => {
                if (!reviewsData || reviewsData.length === 0) {
                    setStatus('empty');
                    return;
                }
                
                const labels = reviewsData.map(d => new Date(d.day).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' }));
                const counts = reviewsData.map(d => d.count);

                setChartData({
                    labels,
                    datasets: [{
                        label: 'Flashcards Revisados',
                        data: counts,
                        backgroundColor: 'rgba(79, 70, 229, 0.6)',
                        borderColor: 'rgba(79, 70, 229, 1)',
                        borderWidth: 2,
                        borderRadius: 6,
                        hoverBackgroundColor: 'rgba(79, 70, 229, 0.8)',
                    }]
                });
                setStatus('success');
            })
            .catch(() => setStatus('error'));
    }, [timeRange]);

    const chartOptions = { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } } };

    const renderContent = () => {
        if (status === 'loading') return <div className="chart-container skeleton"></div>;
        if (status === 'error') return <p>Não foi possível carregar os dados do gráfico.</p>;
        if (status === 'empty') return <p>Sem dados de revisão para este período.</p>;
        return <Bar data={chartData} options={chartOptions} />;
    };

    return (
        <div className="card-custom">
            <div className="card-header">
                <h2>Atividade de Revisão</h2>
                <div className="time-range-selector">
                    {[7, 30, 90].map(range => (
                        <button key={range} className={`time-range-btn ${timeRange === range ? 'active' : ''}`} onClick={() => setTimeRange(range)}>
                            {range}d
                        </button>
                    ))}
                </div>
            </div>
            <div className="chart-container-wrapper">
                {renderContent()}
            </div>
        </div>
    );
};

const InsightsSection = () => {
    const [insights, setInsights] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        fetchPerformanceInsights()
            .then(setInsights)
            .catch(console.error)
            .finally(() => setLoading(false));
    }, []);

    return (
        <section className="insights-grid">
            <div className="card-custom" id="difficult-decks-card">
                <div className="card-header">
                     <h2>Baralhos a Focar</h2>
                </div>
                {loading ? (
                    <div className="skeleton-list">{[...Array(3)].map((_, i) => <div key={i} className="skeleton-list-item"></div>)}</div>
                ) : (
                    <ul className="difficult-decks-list">
                        {insights?.difficultDecks && insights.difficultDecks.length > 0 ? (
                            insights.difficultDecks.map(deck => (
                                <li key={deck.deck_id}>
                                    <div className="deck-info">
                                        <span className="deck-name">{deck.deck_title}</span>
                                        <span className="error-rate">Taxa de erro: {Math.round(deck.error_rate)}%</span>
                                    </div>
                                    <Link to={`/study/${deck.deck_id}`} className="btn btn-secondary btn-sm">Revisar</Link>
                                </li>
                            ))
                        ) : (
                            <li><p>Ótimo trabalho! Nenhum baralho com alta taxa de erro detectado.</p></li>
                        )}
                    </ul>
                )}
            </div>
            <div className="card-custom" id="ai-tutor-card">
                <div className="card-header">
                    <h2>Seu Tutor IA</h2>
                </div>
                 {loading ? (
                    <div className="skeleton-text-block">
                        <div className="skeleton-line"></div>
                        <div className="skeleton-line"></div>
                        <div className="skeleton-line short"></div>
                    </div>
                ) : (
                    <p className="ai-insight-content">
                        {insights?.insight || "Continue estudando para receber insights personalizados do seu tutor IA!"}
                    </p>
                )}
            </div>
        </section>
    );
};

const Achievements = () => {
    const [achievements, setAchievements] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const loadAchievements = async () => {
            try {
                const data = await fetchUserAchievements();
                setAchievements(data);
            } catch (error) {
                console.error('Erro ao carregar conquistas:', error);
                setAchievements([
                    { icon: 'fa-fire', title: 'Estudante Dedicado', description: 'Mantenha uma sequência de 7 dias.', current_progress: 0, target_value: 7, color: 'warning' },
                    { icon: 'fa-book-reader', title: 'Leitor Voraz', description: 'Revise 100 flashcards.', current_progress: 0, target_value: 100, color: 'info' },
                    { icon: 'fa-brain', title: 'Mestre do Saber', description: 'Domine 50 flashcards.', current_progress: 0, target_value: 50, color: 'success' },
                    { icon: 'fa-users', title: 'Criador de Conteúdo', description: 'Crie 5 baralhos.', current_progress: 0, target_value: 5, color: 'primary' }
                ]);
            } finally {
                setLoading(false);
            }
        };

        loadAchievements();
    }, []);

    if (loading) {
        return (
            <div className="card-custom">
                <div className="card-header"><h2>Conquistas</h2></div>
                <div className="skeleton-list">
                    {[...Array(4)].map((_, i) => <div key={i} className="skeleton-list-item"></div>)}
                </div>
            </div>
        );
    }

    return (
        <div className="card-custom">
            <div className="card-header"><h2>Conquistas</h2></div>
            <ul className="achievements-list">
                {achievements.map((ach, index) => {
                    const isCompleted = ach.is_completed;
                    const progress = ach.current_progress || 0;
                    const target = ach.target_value;
                    
                    return (
                        <li key={ach.id || index} className={`achievement-item ${isCompleted ? 'completed' : ''}`}>
                            <div className={`achievement-icon ${ach.color} ${isCompleted ? 'completed' : ''}`}>
                                <i className={`fas ${ach.icon}`}></i>
                            </div>
                            <div className="achievement-details">
                                <div className="achievement-info">
                                    <h4>
                                        {ach.title}
                                        {isCompleted && <span style={{color: '#10b981', marginLeft: '8px'}}>✓</span>}
                                    </h4>
                                    <span className="achievement-progress-text">
                                        {progress}/{target}
                                    </span>
                                </div>
                                <p>{ach.description}</p>
                                {isCompleted && ach.completed_at && (
                                    <p className="completion-date">
                                        🏆 Completado em {new Date(ach.completed_at).toLocaleDateString('pt-BR')}
                                    </p>
                                )}
                                <div className="progress-bar">
                                    <div 
                                        className={`progress-bar-fill ${isCompleted ? 'completed' : ''}`}
                                        style={{ width: `${Math.min((progress / target) * 100, 100)}%` }}
                                    ></div>
                                </div>
                            </div>
                            {isCompleted && <div className="completed-badge">Concluída!</div>}
                        </li>
                    );
                })}
            </ul>
        </div>
    );
};

function Progress() {
    return (
        <>
            <Header />
            <main className="progress-main">
                <div className="progress-header">
                    <h1>Sua Jornada de Aprendizado</h1>
                    <p>Analise seu desempenho e descubra onde focar para melhorar a cada dia.</p>
                </div>
                
                <StatsGrid />

                <div className="progress-layout">
                    <div className="main-column">
                       <ActivityChart />
                       <InsightsSection />
                    </div>
                    <aside className="sidebar-column">
                        <Achievements />
                    </aside>
                </div>
            </main>
        </>
    );
}

export default Progress;