import React, { useEffect, useState } from 'react';
import {
    View,
    Text,
    StyleSheet,
    ScrollView,
    TouchableOpacity,
    RefreshControl,
} from 'react-native';
import { Link, router } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/contexts/AuthContext';
import { formatCurrency } from '@/lib/money';
import { Invoice, Client } from '@/types/database';

interface InvoiceWithClient extends Invoice {
    client: { name: string } | null;
}

export default function DashboardScreen() {
    const { user, signOut } = useAuth();
    const [invoices, setInvoices] = useState<InvoiceWithClient[]>([]);
    const [stats, setStats] = useState({
        invoiceCount: 0,
        clientCount: 0,
        totalRevenue: 0,
    });
    const [refreshing, setRefreshing] = useState(false);

    const fetchData = async () => {
        if (!user) return;

        // Fetch recent invoices
        const { data: invoiceData } = await supabase
            .from('invoices')
            .select('*, client:clients(name)')
            .eq('user_id', user.id)
            .order('created_at', { ascending: false })
            .limit(5);

        setInvoices((invoiceData as InvoiceWithClient[]) || []);

        // Fetch stats
        const { count: invoiceCount } = await supabase
            .from('invoices')
            .select('*', { count: 'exact', head: true })
            .eq('user_id', user.id);

        const { count: clientCount } = await supabase
            .from('clients')
            .select('*', { count: 'exact', head: true })
            .eq('user_id', user.id);

        const { data: totalData } = await supabase
            .from('invoices')
            .select('total_cents')
            .eq('user_id', user.id);

        const totalRevenue = totalData?.reduce((sum: number, inv: any) => sum + inv.total_cents, 0) || 0;

        setStats({
            invoiceCount: invoiceCount || 0,
            clientCount: clientCount || 0,
            totalRevenue,
        });
    };

    useEffect(() => {
        fetchData();
    }, [user]);

    const onRefresh = async () => {
        setRefreshing(true);
        await fetchData();
        setRefreshing(false);
    };

    return (
        <ScrollView
            style={styles.container}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        >
            {/* Header */}
            <View style={styles.header}>
                <View>
                    <Text style={styles.greeting}>Welcome back!</Text>
                    <Text style={styles.email}>{user?.email}</Text>
                </View>
                <TouchableOpacity onPress={signOut} style={styles.signOutButton}>
                    <Text style={styles.signOutText}>Sign Out</Text>
                </TouchableOpacity>
            </View>

            {/* Stats */}
            <View style={styles.statsContainer}>
                <View style={[styles.statCard, { backgroundColor: '#EEF2FF' }]}>
                    <Text style={styles.statValue}>{stats.invoiceCount}</Text>
                    <Text style={styles.statLabel}>Invoices</Text>
                </View>
                <View style={[styles.statCard, { backgroundColor: '#ECFDF5' }]}>
                    <Text style={styles.statValue}>{formatCurrency(stats.totalRevenue)}</Text>
                    <Text style={styles.statLabel}>Revenue</Text>
                </View>
                <View style={[styles.statCard, { backgroundColor: '#F5F3FF' }]}>
                    <Text style={styles.statValue}>{stats.clientCount}</Text>
                    <Text style={styles.statLabel}>Clients</Text>
                </View>
            </View>

            {/* Quick Actions */}
            <TouchableOpacity
                style={styles.createButton}
                onPress={() => router.push('/invoices/new')}
            >
                <Text style={styles.createButtonText}>+ Create Invoice</Text>
            </TouchableOpacity>

            {/* Recent Invoices */}
            <View style={styles.section}>
                <View style={styles.sectionHeader}>
                    <Text style={styles.sectionTitle}>Recent Invoices</Text>
                    <Link href="/(tabs)/invoices" asChild>
                        <TouchableOpacity>
                            <Text style={styles.viewAllText}>View all</Text>
                        </TouchableOpacity>
                    </Link>
                </View>

                {invoices.length > 0 ? (
                    invoices.map((invoice) => (
                        <TouchableOpacity
                            key={invoice.id}
                            style={styles.invoiceItem}
                            onPress={() => router.push(`/invoices/${invoice.id}`)}
                        >
                            <View>
                                <Text style={styles.invoiceNumber}>{invoice.invoice_number}</Text>
                                <Text style={styles.clientName}>
                                    {invoice.client?.name || 'Unknown Client'}
                                </Text>
                            </View>
                            <View style={styles.invoiceRight}>
                                <Text style={styles.invoiceAmount}>
                                    {formatCurrency(invoice.total_cents, invoice.currency)}
                                </Text>
                                <Text style={styles.invoiceDate}>
                                    {new Date(invoice.invoice_date).toLocaleDateString()}
                                </Text>
                            </View>
                        </TouchableOpacity>
                    ))
                ) : (
                    <View style={styles.emptyState}>
                        <Text style={styles.emptyText}>No invoices yet</Text>
                        <TouchableOpacity onPress={() => router.push('/invoices/new')}>
                            <Text style={styles.emptyLink}>Create your first invoice</Text>
                        </TouchableOpacity>
                    </View>
                )}
            </View>
        </ScrollView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#F9FAFB',
    },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: 16,
        backgroundColor: '#fff',
        borderBottomWidth: 1,
        borderBottomColor: '#E5E7EB',
    },
    greeting: {
        fontSize: 20,
        fontWeight: 'bold',
        color: '#111827',
    },
    email: {
        fontSize: 14,
        color: '#6B7280',
        marginTop: 2,
    },
    signOutButton: {
        paddingHorizontal: 12,
        paddingVertical: 6,
    },
    signOutText: {
        color: '#6B7280',
        fontSize: 14,
    },
    statsContainer: {
        flexDirection: 'row',
        padding: 16,
        gap: 12,
    },
    statCard: {
        flex: 1,
        padding: 16,
        borderRadius: 12,
        alignItems: 'center',
    },
    statValue: {
        fontSize: 18,
        fontWeight: 'bold',
        color: '#111827',
    },
    statLabel: {
        fontSize: 12,
        color: '#6B7280',
        marginTop: 4,
    },
    createButton: {
        backgroundColor: '#4F46E5',
        marginHorizontal: 16,
        padding: 16,
        borderRadius: 12,
        alignItems: 'center',
    },
    createButtonText: {
        color: '#fff',
        fontSize: 16,
        fontWeight: '600',
    },
    section: {
        backgroundColor: '#fff',
        margin: 16,
        borderRadius: 12,
        overflow: 'hidden',
    },
    sectionHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: 16,
        borderBottomWidth: 1,
        borderBottomColor: '#E5E7EB',
    },
    sectionTitle: {
        fontSize: 16,
        fontWeight: '600',
        color: '#111827',
    },
    viewAllText: {
        color: '#4F46E5',
        fontSize: 14,
        fontWeight: '500',
    },
    invoiceItem: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        padding: 16,
        borderBottomWidth: 1,
        borderBottomColor: '#E5E7EB',
    },
    invoiceNumber: {
        fontSize: 15,
        fontWeight: '600',
        color: '#111827',
    },
    clientName: {
        fontSize: 13,
        color: '#6B7280',
        marginTop: 2,
    },
    invoiceRight: {
        alignItems: 'flex-end',
    },
    invoiceAmount: {
        fontSize: 15,
        fontWeight: '600',
        color: '#111827',
    },
    invoiceDate: {
        fontSize: 13,
        color: '#6B7280',
        marginTop: 2,
    },
    emptyState: {
        padding: 32,
        alignItems: 'center',
    },
    emptyText: {
        color: '#6B7280',
        fontSize: 14,
    },
    emptyLink: {
        color: '#4F46E5',
        fontSize: 14,
        marginTop: 8,
    },
});
