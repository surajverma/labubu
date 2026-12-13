import './ui/styles.css';
import { App } from './ui/app';
import { HomeScreen } from './ui/screens/home';
import { BoxScreen } from './ui/screens/box';
import { CollectionScreen } from './ui/screens/collection';
import { DetailScreen } from './ui/screens/detail';
import { SettingsScreen, DEV_ACTIONS } from './ui/screens/settings';
import { OrdersScreen } from './ui/screens/orders';
import { OrderScreen } from './ui/screens/order';
import { ShelfScreen } from './ui/screens/shelf';
import { ProfileScreen } from './ui/screens/profile';
import { newAchievements } from './game/achievements';
import { dayKey } from './game/time';
import { SETS, setProgress } from './game/sets';
import { specFor } from './game/game';
import { sfx } from './audio/sfx';
import { haptic } from './platform';
import './ui/features/economyUi';
import './ui/features/gifts';
import { checkDaily } from './ui/features/daily';
import { startTourIfNew } from './ui/tour';

async function boot(): Promise<void> {
  const params = new URLSearchParams(location.search);
  const dev = params.get('dev');
  if (dev) {
    const { runDev } = await import('./dev');
    runDev(dev, params);
    return;
  }
  const app = new App(document.getElementById('app')!);
  app.register('home', () => new HomeScreen(app));
  app.register('box', () => new BoxScreen(app));
  app.register('collection', () => new CollectionScreen(app));
  app.register('detail', () => new DetailScreen(app));
  app.register('settings', () => new SettingsScreen(app));
  app.register('orders', () => new OrdersScreen(app));
  app.register('order', () => new OrderScreen(app));
  app.register('profile', () => new ProfileScreen(app));
  app.register('shelf', () => new ShelfScreen(app));

  // Set completion → badge (+ coins from Phase 2).
  app.game.hooks.push((g, reason) => {
    if (reason !== 'box' && reason !== 'gift' && reason !== 'order' && reason !== 'import') return;
    const specs = g.save.collection.map(specFor);
    for (const set of SETS) {
      if (set.since > g.contentVersion || g.save.badges.includes(set.id)) continue;
      if (setProgress(set, specs).done) {
        g.save.badges.push(set.id);
        g.addCoins(set.coins, 'set');
        if (reason !== 'import') {
          setTimeout(() => {
            app.toast(`${set.icon} Set complete: ${set.name}! +${set.coins} coins`);
            sfx.fanfare('epic');
            haptic.success();
          }, 1800);
        }
      }
    }
  });

  // Achievements → coins + badge toast.
  app.game.hooks.push((g, reason) => {
    if (reason.startsWith('coins:achievement')) return;
    for (const a of newAchievements(g.save)) {
      g.save.achievements.push(a.id);
      g.save.coins += a.coins;
      g.save.stats.coinsEarned += a.coins;
      if (reason !== 'import') {
        setTimeout(() => {
          app.toast(`${a.icon} Achievement: ${a.name}! +${a.coins} coins`);
          sfx.coin();
        }, 2400);
      }
    }
  });
  // Tab badges: boxes waiting, daily order not played yet.
  const badges = () => {
    const s = app.game.save;
    app.tabBadges.box = s.boxes + s.premiumBoxes || undefined;
    app.tabBadges.play = s.orders.daily[dayKey(Date.now())] ? undefined : 1;
    app.updateTabs();
  };
  app.game.on(badges);
  app.onForeground.push(badges);
  // Coin shower whenever coins go up (orders, recycling, achievements, sets, daily…).
  let lastCoins = app.game.save.coins;
  app.game.on((reason) => {
    const now = app.game.save.coins;
    if (now > lastCoins && reason !== 'import' && reason !== 'reset')
      app.coinShower(now - lastCoins, now);
    lastCoins = now;
  });
  for (const tier of ['epic', 'legendary', 'secret'] as const)
    DEV_ACTIONS.push({
      label: `Next box: ${tier}`,
      run: (a) => {
        a.game.devNextTier = tier;
        a.toast(`Next box will be ${tier}`);
      },
    });
  app.onForeground.push(() => checkDaily(app));
  await app.start();
  startTourIfNew(app);
  (window as unknown as { __app: App; __ready: boolean }).__app = app;
  (window as unknown as { __ready: boolean }).__ready = true;
}

void boot();
