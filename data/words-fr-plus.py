# Usage : python3 data/words-fr-plus.py data/words/fr-plus.json
# Traductions françaises rédigées à la main (v1.6.1) pour les mots sans traduction Segond alignée.
T = """
G0162 emmener captif
G0164 captif
G0197 plus exactement, avec plus de soin
G0247 autrement
G0309 recouvrement de la vue
G0403 rafraîchissement, soulagement
G0477 objection, opposition
G0632 accorder, rendre
G0889 devenir inutile, se pervertir
G0933 palais
G1022 lenteur
G1046 Gadarénien
G1086 Gérasénien
G1511 être
G1663 Éliézer
G1671 Grèce
G1895 puisque, attendu que
G1962 consentir
G20447 attroupement, préoccupation
G20833 désirer vivement, chérir
G2352 briser, opprimer
G2396 voici, vois
G2461 cavalerie, cavaliers
G2497 Jorim
G2689 tenue, vêtement
G3092 Maath
G3375 certes, assurément
G3389 meurtrier de sa mère
G3457 de moulin, meule
G3720 du matin
G3977 plaine, lieu uni
G4055 plus, davantage
G4240 douceur
G4458 de quelque manière, peut-être
G4483 dire
G4530 Salim
G4584 Sémeï
G4688 garde, bourreau
G5107 tel, ainsi
G5372 Philète
G5581 faussement appelé
G5588 rapporteur, médisant
G6000 annoncer
G6001 vase, récipient
G6002 Admin
G6003 rassembler
G6005 vêtir
G6006 jeter un filet
G6007 amome
G6008 bondir
G6011 aiguille
G6013 fruit, produit
G6015 crainte
G6016 nettoyer
G6017 se moquer
G6018 réfléchir
G6020 épreuve
G6022 calomnier
G6027 discussion, recherche
G6028 s'étonner
G6030 s'élancer dehors
G6031 réprimande
G6032 moquerie
G6033 d'ici
G6034 conjurer
G6035 maudit
G6036 survenir
G6037 semer par-dessus
G6041 envier
G6043 Joda
G6044 Josech
G6045 comme
G6046 appesantir
G6048 condamnation
G6050 bénir
G6051 accusateur
G6052 établir
G6053 au-dessous
G6055 couchette
G6058 secret, caché
G6059 entourer
G6060 détourner
G6061 de meule
G6063 savoir, connaître
G6064 gens de la maison
G6065 bâtisseur
G6066 manque de foi
G6067 à peine
G6068 brouillard
G6069 partout
G6070 entourer, dresser un camp
G6071 plus loin
G6072 allumer
G6073 douceur
G6074 ancêtre, père
G6075 mendiant
G6076 se joindre à
G6077 Pyrrhus
G6078 pour la première fois
G6079 vivres, blé
G6080 parente
G6081 s'effondrer
G6083 être au courant, savoir
G6084 Titius
G6085 trou, chas
G6090 oreille
G6092 sortir
G6094 se vanter
G6095 Arni
G6897 clair, limpide
G7013 se glorifier
G7530 c'est bien
G9315 se joindre à une attaque
G9402 humble
G9577 reste
G9992 en figure
G9994 occupée aux soins de la maison
G9995 sacrifié aux idoles
G9996 réconcilier
H0015 désir
H0416 El-Béthel
H0626 rassemblement
H0798 pentes (du Pisga)
H0918 réparer
H1019 Beth-Guilgal
H1037 Beth-Millo
H1040 Beth-Éden
H1550A battant (de porte)
H1729 hameçon
H1928 Hadarézer
H2618 Késed
H2917 argile
H3128 Colombe des térébinthes lointains
H3246 fondement
H3657 plant, cep
H5300 Nephischesim
H5319 lutte
H5433B s'enivrer
H5470 prison
H5796 chèvre
H5899 ville des palmiers
H6171 âne sauvage
H6259 prêt
H7085 incision
H7212 vue
H7773 cri
H7863 hauteur
H8180 centuple
H9005 à, pour
H9007 qui, que
H9008 (article)
H9030 moi, me
H9031 toi, te
H9032 toi, te
H9033 lui, le
H9034 elle, la
H9035 nous
H9036 vous
H9037 vous
H9038 eux, les
H9039 elles, les
"""
import json, sys
d = {}
for line in T.strip().splitlines():
    k, v = line.split(' ', 1); d[k] = v
json.dump(d, open(sys.argv[1], 'w'), ensure_ascii=False, separators=(',', ':'))
print(len(d))
