import { useEffect, useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import {
  ActivityIndicator,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import {
  interaction,
  radii,
  spacing,
  themes,
  typography,
  type ThemeMode,
} from '@paperpilot/design-tokens';
import { mobileAuth, mobileEnvResult } from './src/lib/firebase';

type MobileTabId = 'home' | 'study' | 'practice' | 'groups' | 'profile';

interface MobileTabItem {
  id: MobileTabId;
  label: string;
  glyph: string;
  title: string;
  description: string;
  plannedPhase: string;
}

const MOBILE_TABS: MobileTabItem[] = [
  {
    id: 'home',
    label: 'Home',
    glyph: 'HM',
    title: 'Dashboard',
    description:
      'Preparation overview, active subjects, examination countdown, and topics needing attention.',
    plannedPhase: 'Phase 05',
  },
  {
    id: 'study',
    label: 'Study',
    glyph: 'ST',
    title: 'Papers & Syllabus',
    description:
      'Organised Cambridge resources, personal PDF imports, and syllabus topic tracking.',
    plannedPhase: 'Phase 05',
  },
  {
    id: 'practice',
    label: 'Practice',
    glyph: 'PR',
    title: 'Exam & Flashcards',
    description: 'Timed examination practice, Mistake Intelligence logging, and spaced repetition.',
    plannedPhase: 'Phase 06',
  },
  {
    id: 'groups',
    label: 'Groups',
    glyph: 'GR',
    title: 'Study Groups',
    description:
      'Private invite-only revision circles with shared study goals and safety controls.',
    plannedPhase: 'Phase 09',
  },
  {
    id: 'profile',
    label: 'Profile',
    glyph: 'PF',
    title: 'Account & Session',
    description: 'Session restoration across restarts and non-sensitive student preferences.',
    plannedPhase: 'Active',
  },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<MobileTabId>('home');
  const [themeMode, setThemeMode] = useState<ThemeMode>('dark');
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState<boolean>(!mobileAuth);

  useEffect(() => {
    if (!mobileAuth) {
      setAuthReady(true);
      return;
    }
    const unsubscribe = onAuthStateChanged(mobileAuth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });
    return () => unsubscribe();
  }, []);

  const palette = themes[themeMode];
  const currentTab = MOBILE_TABS.find((t) => t.id === activeTab) ?? MOBILE_TABS[0]!;

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: palette.background }]}>
      <StatusBar style={themeMode === 'dark' ? 'light' : 'dark'} />

      <View
        style={[
          styles.header,
          {
            backgroundColor: palette.surface,
            borderBottomColor: palette.border,
          },
        ]}
      >
        <View>
          <Text style={[styles.brand, { color: palette.textPrimary }]}>PAPERPILOT</Text>
          <Text style={[styles.subtitle, { color: palette.textMuted }]}>{currentTab.title}</Text>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Switch to ${themeMode === 'dark' ? 'light' : 'dark'} theme`}
          onPress={() => setThemeMode((prev) => (prev === 'dark' ? 'light' : 'dark'))}
          style={[
            styles.themeButton,
            {
              backgroundColor: palette.elevatedSurface,
              borderColor: palette.border,
            },
          ]}
        >
          <Text style={[styles.themeButtonText, { color: palette.textPrimary }]}>
            {themeMode === 'dark' ? 'Light' : 'Dark'}
          </Text>
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {!mobileEnvResult.ok && (
          <View
            style={[
              styles.card,
              {
                backgroundColor: palette.surface,
                borderColor: palette.warning,
                marginBottom: spacing.lg,
              },
            ]}
          >
            <Text style={[styles.noticeTitle, { color: palette.warning }]}>
              Firebase configuration missing
            </Text>
            <Text style={[styles.noticeText, { color: palette.textSecondary }]}>
              Add {mobileEnvResult.missingKeys.join(', ')} to apps/mobile/.env before connecting
              mobile authentication.
            </Text>
          </View>
        )}

        <View
          style={[
            styles.card,
            {
              backgroundColor: palette.surface,
              borderColor: palette.border,
            },
          ]}
        >
          <View
            style={[
              styles.badge,
              {
                backgroundColor: palette.accentSubtle,
                borderColor: palette.accent,
              },
            ]}
          >
            <Text style={[styles.badgeText, { color: palette.accent }]}>
              {currentTab.plannedPhase}
            </Text>
          </View>

          <Text style={[styles.pageTitle, { color: palette.textPrimary }]}>{currentTab.title}</Text>
          <Text style={[styles.body, { color: palette.textSecondary }]}>
            {currentTab.description}
          </Text>

          {!authReady ? (
            <ActivityIndicator color={palette.accent} />
          ) : currentTab.id === 'profile' ? (
            <View
              style={[
                styles.noticeBox,
                {
                  backgroundColor: palette.elevatedSurface,
                  borderColor: palette.border,
                },
              ]}
            >
              <Text style={[styles.noticeTitle, { color: palette.textPrimary }]}>
                {user ? (user.email ?? 'Signed in') : 'Signed out'}
              </Text>
              <Text style={[styles.noticeText, { color: palette.textSecondary }]}>
                {user
                  ? 'Session is persisted locally across mobile restarts via AsyncStorage.'
                  : 'Sign in from the web or connect Expo Firebase keys in apps/mobile/.env.'}
              </Text>
              {user && mobileAuth && (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => void signOut(mobileAuth)}
                  style={[
                    styles.themeButton,
                    { borderColor: palette.border, marginTop: spacing.sm },
                  ]}
                >
                  <Text style={[styles.themeButtonText, { color: palette.danger }]}>Sign out</Text>
                </Pressable>
              )}
            </View>
          ) : (
            <View
              style={[
                styles.noticeBox,
                {
                  backgroundColor: palette.elevatedSurface,
                  borderColor: palette.border,
                },
              ]}
            >
              <Text style={[styles.noticeTitle, { color: palette.textPrimary }]}>
                Coming in a later build phase
              </Text>
              <Text style={[styles.noticeText, { color: palette.textSecondary }]}>
                This screen is wired to the mobile navigation shell and shared design tokens.
              </Text>
            </View>
          )}
        </View>
      </ScrollView>

      <View
        accessibilityRole="tablist"
        style={[
          styles.bottomNav,
          {
            backgroundColor: palette.surface,
            borderTopColor: palette.border,
          },
        ]}
      >
        {MOBILE_TABS.map((tab) => {
          const isActive = tab.id === activeTab;
          return (
            <Pressable
              key={tab.id}
              accessibilityRole="tab"
              accessibilityState={{ selected: isActive }}
              accessibilityLabel={tab.label}
              onPress={() => setActiveTab(tab.id)}
              style={styles.navTab}
            >
              <Text
                style={[styles.navGlyph, { color: isActive ? palette.accent : palette.textMuted }]}
              >
                {tab.glyph}
              </Text>
              <Text
                style={[
                  styles.navLabel,
                  { color: isActive ? palette.accent : palette.textSecondary },
                ]}
              >
                {tab.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
  },
  brand: {
    fontSize: typography.sizes.supporting,
    fontWeight: '700',
    letterSpacing: 1.4,
  },
  subtitle: {
    fontSize: typography.sizes.metadata,
    marginTop: 2,
  },
  themeButton: {
    minHeight: interaction.minTouchTargetPx,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    borderRadius: radii.md,
    borderWidth: 1,
  },
  themeButtonText: {
    fontSize: typography.sizes.metadata,
    fontWeight: '600',
  },
  content: {
    padding: spacing.lg,
  },
  card: {
    borderWidth: 1,
    borderRadius: radii.lg,
    padding: spacing.xl,
    gap: spacing.md,
  },
  badge: {
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderRadius: radii.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  badgeText: {
    fontSize: typography.sizes.metadata,
    fontWeight: '600',
  },
  pageTitle: {
    fontSize: typography.sizes.sectionHeading,
    fontWeight: '600',
  },
  body: {
    fontSize: typography.sizes.body,
    lineHeight: 22,
  },
  noticeBox: {
    marginTop: spacing.sm,
    borderWidth: 1,
    borderRadius: radii.md,
    padding: spacing.md,
    gap: spacing.xs,
  },
  noticeTitle: {
    fontSize: typography.sizes.supporting,
    fontWeight: '600',
  },
  noticeText: {
    fontSize: typography.sizes.supporting,
    lineHeight: 19,
  },
  bottomNav: {
    flexDirection: 'row',
    borderTopWidth: 1,
    paddingVertical: spacing.xs,
  },
  navTab: {
    flex: 1,
    minHeight: interaction.minTouchTargetPx,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  navGlyph: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  navLabel: {
    fontSize: 11,
    fontWeight: '500',
  },
});
