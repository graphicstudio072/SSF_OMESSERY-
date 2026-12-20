import React from 'react';
import { useSettings } from '../context/SettingsContext';
import DivisionTitle from './DivisionTitle';
import { ShieldCheck, Phone, Mail } from 'lucide-react';

export default function Footer({ dark = false }) {
  const { settings } = useSettings();
  const currentYear = new Date().getFullYear();
  const contactEmail = (settings.contactEmail || '').trim() || 'sofputhoorsector@gmail.com';
  const contactPhone = (settings.contactPhone || '').trim();

  if (dark) {
    return (
      <footer className="relative z-10 border-t border-white/15 bg-[#1b052e]/70 backdrop-blur-xl text-purple-200/90 text-xs mt-auto">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-center">
            <div>
              <div className="flex items-center space-x-2">
                <span className="w-2.5 h-2.5 rounded-full bg-pink-500 shadow-sm shadow-pink-500/50"></span>
                <span className="font-bold text-white text-sm tracking-wide">
                  <DivisionTitle text={settings.sectorName || 'SSF OMESSERY DIVISION'} slot="footer" />
                </span>
              </div>
              <p className="mt-1 text-purple-200/75">
                IT&apos;S OUR LEGACY — SSF Omessery Division
              </p>
            </div>

            <div className="flex flex-col sm:flex-row md:justify-center items-start sm:items-center space-y-2 sm:space-y-0 sm:space-x-4">
              {contactPhone && (
                <a
                  href={`tel:${contactPhone}`}
                  className="flex items-center hover:text-cyan-300 transition-colors"
                >
                  <Phone className="w-3.5 h-3.5 mr-1.5 text-pink-400" />
                  <span>{contactPhone}</span>
                </a>
              )}
              <a
                href={`mailto:${contactEmail}`}
                className="flex items-center hover:text-cyan-300 transition-colors"
              >
                <Mail className="w-3.5 h-3.5 mr-1.5 text-cyan-300" />
                <span>{contactEmail}</span>
              </a>
            </div>

            <div className="md:text-right text-purple-200/70">
              <p className="flex items-center md:justify-end">
                <span>Official Event Registration Portal</span>
                <ShieldCheck className="w-3.5 h-3.5 ml-1 text-cyan-300 inline" />
              </p>
              <p className="mt-0.5">© {currentYear} SSF Omessery Division. All rights reserved.</p>
            </div>
          </div>
        </div>
      </footer>
    );
  }

  return (
    <footer className="bg-white border-t border-emerald-100 mt-auto text-gray-600 text-xs">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-center">
          <div>
            <div className="flex items-center space-x-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-600"></span>
              <span className="font-bold text-gray-900 text-sm tracking-wide">
                <DivisionTitle text={settings.sectorName || 'SSF OMESSERY DIVISION'} slot="footer" />
              </span>
            </div>
            <p className="mt-1 text-gray-500">
              {settings.eventTheme || 'Moral Revolution for Social Reformation'}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row md:justify-center items-start sm:items-center space-y-2 sm:space-y-0 sm:space-x-4 text-gray-600">
            {contactPhone && (
              <a
                href={`tel:${contactPhone}`}
                className="flex items-center hover:text-emerald-700 transition-colors"
              >
                <Phone className="w-3.5 h-3.5 mr-1 text-emerald-600" />
                <span>{contactPhone}</span>
              </a>
            )}
            <a
              href={`mailto:${contactEmail}`}
              className="flex items-center hover:text-emerald-700 transition-colors"
            >
              <Mail className="w-3.5 h-3.5 mr-1 text-emerald-600" />
              <span>{contactEmail}</span>
            </a>
          </div>

          <div className="md:text-right text-gray-500">
            <p className="flex items-center md:justify-end">
              <span>Official Event Registration Portal</span>
              <ShieldCheck className="w-3.5 h-3.5 ml-1 text-emerald-600 inline" />
            </p>
            <p className="mt-0.5">© {currentYear} SSF Omessery Division. All rights reserved.</p>
          </div>
        </div>
      </div>
    </footer>
  );
}
