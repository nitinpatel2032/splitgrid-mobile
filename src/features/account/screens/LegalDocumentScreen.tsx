import React from 'react';
import { Alert, Linking, ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { useThemedStyles } from '../../../ui/theme';
import { createStyles } from './legal.styles';

const DEVELOPER_WEBSITE = 'https://www.nitinpatel.me/';

type Section = { title: string; body: string };

const TERMS: Section[] = [
  { title: '1. Using SplitGrid', body: 'You may use SplitGrid to organise shared expenses, settlements, temporary group members and contract records. You are responsible for the accuracy of information you enter and for keeping your account secure.' },
  { title: '2. Financial records', body: 'SplitGrid is a record-keeping and calculation tool. It does not hold money, process bank transfers, provide financial advice, guarantee repayment, or independently verify expenses and settlements.' },
  { title: '3. Groups and temporary members', body: 'Group owners and members must only add information they are authorised to manage. Temporary members have no account or app access and are local accounting identities within a group.' },
  { title: '4. Acceptable use', body: 'Do not misuse the service, attempt unauthorised access, upload unlawful content, impersonate others, interfere with operation, or use SplitGrid for fraud or illegal activity.' },
  { title: '5. Availability and changes', body: 'Features may change, be suspended, or be discontinued. We work to keep calculations and data available, but cannot promise uninterrupted or error-free operation.' },
  { title: '6. Account and data removal', body: 'You may remove records where the app permits it and may request account deletion. Some records may be retained when reasonably required for security, legal compliance, backups, or dispute resolution.' },
  { title: '7. Limitation of responsibility', body: 'To the extent permitted by law, the developer is not responsible for losses caused by incorrect user entries, decisions based on app records, unpaid balances, third-party services, or events outside reasonable control.' },
  { title: '8. Updates to these terms', body: 'These terms may be updated as SplitGrid evolves. Continued use after an update means you accept the revised terms.' },
];

const PRIVACY: Section[] = [
  { title: 'Information collected', body: 'SplitGrid may store account details, profile information, group membership, expenses, settlements, contract records, comments, receipts, notification tokens, device sessions and security logs that you provide or generate.' },
  { title: 'How information is used', body: 'Information is used to provide calculations and collaboration features, synchronise devices, send requested notifications, secure accounts, prevent abuse, troubleshoot problems and improve reliability.' },
  { title: 'Device permissions', body: 'Camera and photo access are used only when you choose to attach or scan a receipt. Notification permission is used for account and collaboration alerts. Biometric checks are performed by the device and biometric data is not received by SplitGrid.' },
  { title: 'Sharing', body: 'Group, friendship and contract information is shown to the people you intentionally collaborate with. Data may also be processed by infrastructure providers needed to operate the service. Personal information is not sold.' },
  { title: 'Storage and security', body: 'SplitGrid uses authenticated APIs, encrypted session storage and access controls. No system can guarantee absolute security, so use a strong password and review active sessions regularly.' },
  { title: 'Retention and deletion', body: 'Records are retained while needed to provide the service. Available deletion controls can remove expenses, groups, contracts and team access. Backup or security records may remain for a limited period.' },
  { title: 'Your choices', body: 'You can update profile details, control notifications, revoke sessions, export certain records and delete supported content. Contact the developer for privacy or account-deletion questions.' },
  { title: 'Policy updates', body: 'This policy may be revised when features, providers or legal requirements change. The effective date will be updated when material changes are published.' },
];

function LegalDocument({ intro, sections }: { intro: string; sections: Section[] }) {
  const styles = useThemedStyles(createStyles);
  const openWebsite = async () => {
    try {
      await Linking.openURL(DEVELOPER_WEBSITE);
    } catch {
      Alert.alert('Unable to open website', DEVELOPER_WEBSITE);
    }
  };
  return <ScrollView style={styles.container} contentContainerStyle={styles.content}>
    <Text style={styles.updated}>Effective date: 11 August 2026</Text>
    <Text style={styles.intro}>{intro}</Text>
    {sections.map((section) => <View key={section.title} style={styles.section}><Text style={styles.title}>{section.title}</Text><Text style={styles.body}>{section.body}</Text></View>)}
    <TouchableOpacity onPress={() => void openWebsite()}><Text style={styles.link}>Developer website: nitinpatel.me</Text></TouchableOpacity>
  </ScrollView>;
}

export const TermsScreen = () => <LegalDocument intro="These Terms & Conditions govern your use of SplitGrid. Please read them before creating an account or recording financial information." sections={TERMS} />;
export const PrivacyPolicyScreen = () => <LegalDocument intro="This Privacy Policy explains what SplitGrid processes and the choices available to you." sections={PRIVACY} />;